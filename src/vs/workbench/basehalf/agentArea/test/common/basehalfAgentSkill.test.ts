/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { URI } from '../../../../../base/common/uri.js';
import { parse as parseYaml } from '../../../../../base/common/yaml.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { readBaseHalfBoard } from '../../../../../platform/basehalfBoards/common/basehalfBoardReader.js';
import { readBaseHalfBoardSerialEntry } from '../../../../../platform/basehalfBoards/common/basehalfBoardSerialHost.js';
import { readBaseHalfWorldExpectations } from '../../../../../platform/basehalfBoards/common/basehalfWorldRunExpect.js';
import { testFootprints } from '../../../../../platform/basehalfBoards/test/common/basehalfBoardTestFootprints.js';
import { IBaseHalfWorldBodySense } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { readBaseHalfWorld } from '../../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import { writeBaseHalfNoteBlock } from '../../../markdown/common/basehalfNoteWriter.js';
import { BASEHALF_AGENT_BOARD_EXAMPLE, BASEHALF_AGENT_BOARDS_SECTION, BASEHALF_AGENT_RUNNING_BOARD_SECTION } from '../../common/basehalfAgentBoardsSection.js';
import { BASEHALF_AGENT_SHARED_SECTIONS } from '../../common/basehalfAgentLaunchInstructions.js';
import { BASEHALF_AGENT_EXPECT, BASEHALF_AGENT_HEAT_BODIES, BASEHALF_AGENT_HEAT_FAN, BASEHALF_AGENT_HEAT_HEATER, BASEHALF_AGENT_HEAT_THERMISTOR, BASEHALF_AGENT_HEATS, BASEHALF_AGENT_RUNNING_BOARD_PARTS, BASEHALF_AGENT_RUNNING_WORLD_EXAMPLE, BASEHALF_AGENT_RUNNING_WORLD_SECTION, BASEHALF_AGENT_SERIAL_FILE, BASEHALF_AGENT_TRAIL, BASEHALF_AGENT_TRAIL_COLOR, BASEHALF_AGENT_TRAIL_ON } from '../../common/basehalfAgentRunningWorldSection.js';
import {
	BASEHALF_AGENT_COMMENTS_SECTION,
	BASEHALF_AGENT_HARDWARE_SECTION,
	BASEHALF_AGENT_NOTE_FILES_SECTION,
	BASEHALF_AGENT_NOTE_FORMATS_SECTION,
	BASEHALF_AGENT_OWN_IMAGE_SECTION,
	BASEHALF_AGENT_SKILL_BOARDS_MARKDOWN,
	BASEHALF_AGENT_SKILL_COPY_SEGMENTS,
	BASEHALF_AGENT_SKILL_DESCRIPTION,
	BASEHALF_AGENT_SKILL_FILES,
	BASEHALF_AGENT_SKILL_HOME_PAGE,
	BASEHALF_AGENT_SKILL_MARKDOWN,
	BASEHALF_AGENT_SKILL_REPOSITORY,
	BASEHALF_AGENT_SKILL_RUNNING_MARKDOWN,
	BASEHALF_AGENT_SKILL_TARGETS,
	BASEHALF_AGENT_SKILL_VERSION,
	BASEHALF_AGENT_SKILL_WITHOUT_BASEHALF,
	BASEHALF_AGENT_SKILL_WORLDS_MARKDOWN,
	baseHalfAgentSkillCopyChanges,
	baseHalfAgentSkillNamedFiles,
	baseHalfAgentSkillOffer,
	baseHalfAgentSkillState,
	baseHalfAgentSkillVersion,
	baseHalfIsAgentSkillFolder,
	baseHalfIsAgentSkillText
} from '../../common/basehalfAgentSkill.js';
import { BASEHALF_AGENT_WORLD_EXAMPLE, BASEHALF_AGENT_WORLDS_SECTION } from '../../common/basehalfAgentWorldsSection.js';

suite('BaseHalfAgentSkill', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	test('is a skill an agent can load: front matter first, a description that names what to recognize, and a short body', () => {
		const lines = BASEHALF_AGENT_SKILL_MARKDOWN.split('\n');
		const close = lines.indexOf('---', 1);
		const frontmatter = parseYaml(lines.slice(1, close).join('\n'), []);
		const field = (key: string) => frontmatter?.type === 'map' ? frontmatter.properties.find(property => property.key.value === key)?.value : undefined;
		const scalar = (key: string) => {
			const value = field(key);
			return value?.type === 'scalar' ? value.value : undefined;
		};
		const metadata = field('metadata');
		const version = metadata?.type === 'map' ? metadata.properties.find(property => property.key.value === 'version')?.value : undefined;

		assert.deepStrictEqual({
			opensWithFence: lines[0],
			name: scalar('name'),
			// Read back through YAML: the colon inside the description stays text.
			description: scalar('description'),
			withinLimit: BASEHALF_AGENT_SKILL_DESCRIPTION.length <= 1024,
			recognizableBy: ['`.bh/`', '`upstream`'].filter(cue => !BASEHALF_AGENT_SKILL_DESCRIPTION.includes(cue)),
			// The sign comes first, with the instruction to look for it in the working folder only.
			leadsWithTheSign: BASEHALF_AGENT_SKILL_DESCRIPTION.startsWith('A folder that contains a hidden `.bh/` directory is a BaseHalf workspace.') && BASEHALF_AGENT_SKILL_DESCRIPTION.includes('check whether your working folder has `.bh/`') && !/above/.test(BASEHALF_AGENT_SKILL_DESCRIPTION),
			version: version?.type === 'scalar' ? version.value : undefined,
			underLineLimit: lines.length < 500,
			// An agent reads `SKILL.md` whole whenever it uses the skill: 15,825 bytes in versions 22 and 23, where
			// version 21, with the hardware in it, was 101,845 (D186). The hardware is in the files beside it.
			underSizeLimit: VSBuffer.fromString(BASEHALF_AGENT_SKILL_MARKDOWN).byteLength < 20_000
		}, {
			opensWithFence: '---',
			name: 'basehalf',
			description: BASEHALF_AGENT_SKILL_DESCRIPTION,
			withinLimit: true,
			recognizableBy: [],
			leadsWithTheSign: true,
			version: BASEHALF_AGENT_SKILL_VERSION,
			underLineLimit: true,
			underSizeLimit: true
		});
	});

	test('says where a card\'s badge is, holds the launch sections word for word, and dictates no reading order', () => {
		const body = BASEHALF_AGENT_SKILL_MARKDOWN.slice(BASEHALF_AGENT_SKILL_MARKDOWN.indexOf('\n---\n') + 5);
		const phrases = [
			// The first thing it says is how to tell a BaseHalf workspace.
			'A folder is a BaseHalf workspace when it contains a `.bh/` directory.',
			'When it has no `.bh/` and a folder above it has one, that folder is the workspace folder.',
			'whether or not BaseHalf is running',
			'## A card\'s badge',
			'under `description` in `.bh/mirror/<path>/badge.yaml`',
			'`.bh/mirror/<path>/upstream.yaml`',
			'under the `upstream` key of its frontmatter',
			'It is stored nowhere. Find it by searching',
			'Read it from disk when you need it, and again before you rely on it later.',
			'You can move and rename files and folders with ordinary tools.',
			// D63: generation cards and their drafts.
			'`.bh/mirror/<path>/generation.yaml`',
			'`made.yaml`',
			'basehalf --generate'
		];
		assert.deepStrictEqual({
			missing: phrases.filter(phrase => !body.includes(phrase)),
			sharedSections: body.includes(BASEHALF_AGENT_SHARED_SECTIONS.join('\n')),
			// It publishes where things are; it does not tell an agent what to read first.
			dictatesOrder: /read (?:its|the) upstream (?:items |files )?first/i.test(body),
			// A skill is used outside Agent Area too.
			claimsAgentArea: body.includes('started from BaseHalf\'s Agent Area'),
			retired: ['.bhnode', '--run-node', 'outputs/', 'host.videoCatalog', 'Video node'].filter(phrase => BASEHALF_AGENT_SKILL_MARKDOWN.includes(phrase))
		}, { missing: [], sharedSections: true, dictatesOrder: false, claimsAgentArea: false, retired: [] });
	});

	test('says what it is where BaseHalf is not installed: only BaseHalf makes `.bh/`, the skill makes no workspace, and where BaseHalf is, as statements (agent skill, "The published copy")', () => {
		const body = BASEHALF_AGENT_SKILL_MARKDOWN.slice(BASEHALF_AGENT_SKILL_MARKDOWN.indexOf('\n---\n') + 5);
		const first = body.slice(body.indexOf('## Is this a BaseHalf workspace?'), body.indexOf('## A card\'s badge'));
		assert.deepStrictEqual({
			version: BASEHALF_AGENT_SKILL_VERSION,
			// In the first section, which an agent reads to decide whether the rest applies.
			inFirstSection: first.includes(`\n\n${BASEHALF_AGENT_SKILL_WITHOUT_BASEHALF}\n\n`),
			missing: [
				'Only BaseHalf makes `.bh/`, when it shows a folder as a canvas.',
				'Having this skill makes no folder a workspace.',
				`at ${BASEHALF_AGENT_SKILL_HOME_PAGE};`,
				`its source is at ${BASEHALF_AGENT_SKILL_REPOSITORY}.`
			].filter(phrase => !BASEHALF_AGENT_SKILL_WITHOUT_BASEHALF.includes(phrase)),
			where: [BASEHALF_AGENT_SKILL_HOME_PAGE, BASEHALF_AGENT_SKILL_REPOSITORY],
			// It publishes what is so. It does not send an agent to recommend BaseHalf or to make a workspace.
			tellsTheAgentWhatToDo: /\b(?:recommend|suggest|tell the user|install|download|create|you should|must)\b/i.test(BASEHALF_AGENT_SKILL_WITHOUT_BASEHALF),
			// Every session on the machine reads the description: it stays as it was, with no word of where BaseHalf is.
			inDescription: /basehalf\.com|github\.com/.test(BASEHALF_AGENT_SKILL_DESCRIPTION),
			inLaunchInstruction: BASEHALF_AGENT_SHARED_SECTIONS.join('\n').includes(BASEHALF_AGENT_SKILL_HOME_PAGE)
		}, {
			version: '29',
			inFirstSection: true,
			missing: [],
			where: ['https://basehalf.com', 'https://github.com/Pointa-Labs/basehalf'],
			tellsTheAgentWhatToDo: false,
			inDescription: false,
			inLaunchInstruction: false
		});
	});

	test('says where an image or a sound the agent made itself goes: the folder of the canvas the selection names, after the shared sections and outside the launch instruction', () => {
		const body = BASEHALF_AGENT_SKILL_MARKDOWN.slice(BASEHALF_AGENT_SKILL_MARKDOWN.indexOf('\n---\n') + 5);
		const section = BASEHALF_AGENT_OWN_IMAGE_SECTION.join('\n');
		assert.deepStrictEqual({
			version: BASEHALF_AGENT_SKILL_VERSION,
			inBody: body.includes(section),
			afterShared: body.indexOf(section) > body.indexOf(BASEHALF_AGENT_SHARED_SECTIONS.join('\n')),
			beforeTheFormats: body.indexOf(section) < body.indexOf(BASEHALF_AGENT_NOTE_FORMATS_SECTION.join('\n')),
			missing: ['a tool of your own', 'the folder of the canvas the user works on', '`.bh/cache/selection.yaml`', '`folder`', 'ask the user'].filter(phrase => !section.includes(phrase)),
			inLaunchInstruction: BASEHALF_AGENT_SHARED_SECTIONS.join('\n').includes('image you make')
		}, { version: '29', inBody: true, afterShared: true, beforeTheFormats: true, missing: [], inLaunchInstruction: false });
	});

	test('describes the record of what the user selected, and names the request it answers', () => {
		const body = BASEHALF_AGENT_SKILL_MARKDOWN.slice(BASEHALF_AGENT_SKILL_MARKDOWN.indexOf('\n---\n') + 5);
		const section = body.slice(body.indexOf('## What the user selected'), body.indexOf('\n## ', body.indexOf('## What the user selected') + 1));
		assert.deepStrictEqual({
			version: BASEHALF_AGENT_SKILL_VERSION,
			// Only in a BaseHalf workspace, so that every other session is not sent looking.
			namesTheRequest: BASEHALF_AGENT_SKILL_DESCRIPTION.includes('In such a workspace, also use it when a request does not say which file or text it is about')
				// It does not say that a record is there.
				&& BASEHALF_AGENT_SKILL_DESCRIPTION.endsWith('BaseHalf can record what the user selected.'),
			afterTheBadge: body.indexOf('## What the user selected') > body.indexOf('## A card\'s badge'),
			missing: [
				'`.bh/cache/selection.yaml`',
				'it is about what they selected',
				'the request wins',
				'only while BaseHalf is open',
				// True with the record missing: a user can stop sharing the selection and keep the skill.
				'and the user shares the selection',
				'When there is no file, you cannot know what the user selected: ask what they mean.',
				'Never write it.',
				'`selected`', '`folder`', '`card`', '`cards`', '`paths`', '`text`', '`path`', '`first_line`', '`last_line`', '`text_is_cut: true`',
				'The workspace folder itself is `.`.'
			].filter(phrase => !section.includes(phrase)),
			inLaunchInstruction: BASEHALF_AGENT_SHARED_SECTIONS.join('\n').includes('selection.yaml')
		}, { version: '29', namesTheRequest: true, afterTheBadge: true, missing: [], inLaunchInstruction: false });
	});

	test('tells agents where comments are, that highlights are entries apart, how to quote a passage, and that they write with their name and never change the user\'s unasked, after the formats (comments, "Agents")', () => {
		const body = BASEHALF_AGENT_SKILL_MARKDOWN.slice(BASEHALF_AGENT_SKILL_MARKDOWN.indexOf('\n---\n') + 5);
		const section = BASEHALF_AGENT_COMMENTS_SECTION.join('\n');
		assert.deepStrictEqual({
			version: BASEHALF_AGENT_SKILL_VERSION,
			inBody: body.includes(section),
			last: body.indexOf(section) > body.indexOf(BASEHALF_AGENT_NOTE_FORMATS_SECTION.join('\n')),
			missing: [
				'`.bh/mirror/<path>/comments.yaml`',
				'An entry with `text` is a comment',
				'An entry without `text` and `replies` is a highlight',
				'A comment has no color.',
				'copied exactly from the text as BaseHalf\'s reader shows it',
				'counted from 1 in the file, not the number printed on the page',
				'`place: [x, y]`',
				'Set it to your own name',
				'append to its `replies`',
				'to answer about a highlight, add a comment with its `quote`',
				'Change or delete the user\'s highlights, comments, and replies only when the user asks.'
			].filter(phrase => !section.includes(phrase)),
			selectionNamesComments: body.includes('- `comment`: the comment whose note, or the highlight whose tools, the user has open'),
			inLaunchInstruction: BASEHALF_AGENT_SHARED_SECTIONS.join('\n').includes('comments.yaml')
		}, { version: '29', inBody: true, last: true, missing: [], selectionNamesComments: true, inLaunchInstruction: false });
	});

	test('tells agents where a note\'s files are, how to put one in and take one out, before the formats and outside the launch instruction (files in notes, rule 47)', () => {
		const body = BASEHALF_AGENT_SKILL_MARKDOWN.slice(BASEHALF_AGENT_SKILL_MARKDOWN.indexOf('\n---\n') + 5);
		const section = BASEHALF_AGENT_NOTE_FILES_SECTION.join('\n');
		assert.deepStrictEqual({
			version: BASEHALF_AGENT_SKILL_VERSION,
			inBody: body.includes(section),
			afterOwnImage: body.indexOf(BASEHALF_AGENT_OWN_IMAGE_SECTION.join('\n')) < body.indexOf(section),
			beforeTheFormats: body.indexOf(section) < body.indexOf(BASEHALF_AGENT_NOTE_FORMATS_SECTION.join('\n')),
			missing: [
				'`.bh/attachments/<folder>/`, one folder per note',
				'10 random lowercase letters and digits',
				'that has `.bh/` or `.git`',
				'Never overwrite a file there',
				'other than `-`, `.`, `_`, `~`, and `/` written as `%XX`',
				'To take a file out of a note, remove its link. Never move, rename, or delete anything under `.bh/`.',
				'A selected file under `.bh/attachments/` belongs to the note whose links name its folder.',
			].filter(phrase => !section.includes(phrase)),
			inLaunchInstruction: BASEHALF_AGENT_SHARED_SECTIONS.join('\n').includes('attachments')
		}, { version: '29', inBody: true, afterOwnImage: true, beforeTheFormats: true, missing: [], inLaunchInstruction: false });
	});

	test('tells agents the formats a note keeps, each spelled as BaseHalf\'s writer writes it, before the comments and outside the launch instruction (note formats, rule 86)', () => {
		const body = BASEHALF_AGENT_SKILL_MARKDOWN.slice(BASEHALF_AGENT_SKILL_MARKDOWN.indexOf('\n---\n') + 5);
		const section = BASEHALF_AGENT_NOTE_FORMATS_SECTION.join('\n');
		const text = (value: string, styles: object = {}) => ({ type: 'text', text: value, styles });
		const paragraph = (...content: unknown[]) => ({ type: 'paragraph', props: {}, content, children: [] });
		const forms = [
			paragraph(text('underlined words', { underline: true })),
			paragraph(text('red words', { textColor: 'red' })),
			paragraph(text('words on yellow', { backgroundColor: 'yellow' })),
			paragraph(text('both', { textColor: 'red', backgroundColor: 'yellow' })),
			{ type: 'image', props: { url: 'diagram.png', name: 'Diagram', caption: '', showPreview: true, previewWidth: 320 }, children: [] },
			{ type: 'image', props: { url: 'photo.png', name: 'Photo', caption: 'A caption', showPreview: true }, children: [] },
			{ type: 'video', props: { url: 'clip.mp4', name: 'clip.mp4', caption: '', showPreview: true }, children: [] },
			{ type: 'audio', props: { url: 'talk.mp3', name: 'talk.mp3', caption: '', showPreview: true }, children: [] },
			paragraph({ type: 'link', href: 'my%20file.md', content: [text('my file')] })
		].map(block => `\`${writeBaseHalfNoteBlock(block)}\``);
		const toggle = writeBaseHalfNoteBlock({ type: 'toggleListItem', props: {}, content: [text('Title')], children: [paragraph(text('The blocks it holds.'))] });
		assert.deepStrictEqual({
			version: BASEHALF_AGENT_SKILL_VERSION,
			last: body.indexOf(section) < body.indexOf(BASEHALF_AGENT_COMMENTS_SECTION.join('\n')) && body.trimEnd().endsWith(BASEHALF_AGENT_HARDWARE_SECTION.join('\n')),
			notWritten: forms.filter(form => !section.includes(form)),
			toggle: section.includes(`\`\`\`\n${toggle}\n\`\`\``),
			palette: ['gray `#9b9a97` and `#3f3e3b`', 'pink `#e36aaf` and `#62294b`'].filter(color => !section.includes(color)),
			keepsOthers: section.includes('keeps any other spelling as written'),
			inLaunchInstruction: BASEHALF_AGENT_SHARED_SECTIONS.join('\n').includes('<u>')
		}, { version: '29', last: true, notWritten: [], toggle: true, palette: [], keepsOthers: true, inLaunchInstruction: false });
	});

	test('ends with what a world, a board, and a world that runs are, and names the file beside it that holds each in full (agent skill, "The skill", item 9, D186)', () => {
		const body = BASEHALF_AGENT_SKILL_MARKDOWN.slice(BASEHALF_AGENT_SKILL_MARKDOWN.indexOf('\n---\n') + 5);
		const section = BASEHALF_AGENT_HARDWARE_SECTION.join('\n');
		assert.deepStrictEqual({
			version: BASEHALF_AGENT_SKILL_VERSION,
			last: body.trimEnd().endsWith(section) && body.indexOf(section) > body.indexOf(BASEHALF_AGENT_COMMENTS_SECTION.join('\n')),
			fewLines: section.split('\n').length <= 10,
			missing: [
				'## Worlds, boards, and machines', '`.world.json` is a world: a 3D part or product', '`.board.json` is a circuit board', 'with its firmware against its circuit',
				'a world that holds boards runs them', 'without a window of BaseHalf', 'Each is in full in a file beside this one:',
				'- [worlds.md](worlds.md): ', '- [boards.md](boards.md): ', '- [running.md](running.md): ', 'selected: "world"', 'selected: "board"'
			].filter(phrase => !section.includes(phrase)),
			// It says where things are, not what to read or when (D36).
			tellsWhatToRead: /\b(?:read|load|consult|first|before you)\b/i.test(section),
			// The hardware is beside `SKILL.md`, not in it.
			hardwareInSkill: [BASEHALF_AGENT_WORLDS_SECTION, BASEHALF_AGENT_BOARDS_SECTION, BASEHALF_AGENT_RUNNING_BOARD_SECTION, BASEHALF_AGENT_RUNNING_WORLD_SECTION]
				.filter(hardware => BASEHALF_AGENT_SKILL_MARKDOWN.includes(hardware[0])).map(hardware => hardware[0])
		}, { version: '29', last: true, fewLines: true, missing: [], tellsWhatToRead: false, hardwareInSkill: [] });
	});

	test('is a folder of `SKILL.md` and the three files of the hardware, each begun by its title and a line of what it covers, and each section in one file (agent skill, "The files of the hardware")', () => {
		const shape = (text: string) => {
			const lines = text.split('\n');
			return {
				title: lines[0],
				// A title, a blank line, the line of what it covers, a blank line, and its first section; no front matter.
				begun: lines[1] === '' && lines[2].length > 0 && !lines[2].startsWith('#') && lines[3] === '' && lines[4].startsWith('## '),
				endsWithOneLineBreak: text.endsWith('\n') && !text.endsWith('\n\n')
			};
		};
		const holders = (section: readonly string[]) => BASEHALF_AGENT_SKILL_FILES.filter(file => file.text.includes(section.join('\n'))).map(file => file.name);
		assert.deepStrictEqual({
			names: BASEHALF_AGENT_SKILL_FILES.map(file => file.name),
			texts: BASEHALF_AGENT_SKILL_FILES.map(file => file.text === [BASEHALF_AGENT_SKILL_MARKDOWN, BASEHALF_AGENT_SKILL_WORLDS_MARKDOWN, BASEHALF_AGENT_SKILL_BOARDS_MARKDOWN, BASEHALF_AGENT_SKILL_RUNNING_MARKDOWN][BASEHALF_AGENT_SKILL_FILES.indexOf(file)]),
			shapes: BASEHALF_AGENT_SKILL_FILES.slice(1).map(file => shape(file.text)),
			holders: {
				worlds: holders(BASEHALF_AGENT_WORLDS_SECTION),
				boards: holders(BASEHALF_AGENT_BOARDS_SECTION),
				runningBoard: holders(BASEHALF_AGENT_RUNNING_BOARD_SECTION),
				runningWorld: holders(BASEHALF_AGENT_RUNNING_WORLD_SECTION)
			},
			// The run of a world is made of the runs of its boards, which come first; both are headings of the second level.
			runningOrder: BASEHALF_AGENT_SKILL_RUNNING_MARKDOWN.indexOf(BASEHALF_AGENT_RUNNING_BOARD_SECTION.join('\n')) < BASEHALF_AGENT_SKILL_RUNNING_MARKDOWN.indexOf(BASEHALF_AGENT_RUNNING_WORLD_SECTION.join('\n')),
			runningHeadings: BASEHALF_AGENT_SKILL_RUNNING_MARKDOWN.split('\n').filter(line => /^#{1,3} /.test(line))
		}, {
			names: ['SKILL.md', 'worlds.md', 'boards.md', 'running.md'],
			texts: [true, true, true, true],
			shapes: [
				{ title: '# Worlds', begun: true, endsWithOneLineBreak: true },
				{ title: '# Boards', begun: true, endsWithOneLineBreak: true },
				{ title: '# Running boards and worlds', begun: true, endsWithOneLineBreak: true }
			],
			holders: { worlds: ['worlds.md'], boards: ['boards.md'], runningBoard: ['running.md'], runningWorld: ['running.md'] },
			runningOrder: true,
			runningHeadings: ['# Running boards and worlds', '## Running a board', '### Logic of your own', '## Running a world: a machine that works']
		});
	});

	test('names each file beside `SKILL.md` by a link, and no file of the skill names a file the skill does not have (agent skill, "The files of the hardware")', () => {
		const names = BASEHALF_AGENT_SKILL_FILES.map(file => file.name);
		assert.deepStrictEqual({
			namedBySkill: baseHalfAgentSkillNamedFiles(BASEHALF_AGENT_SKILL_MARKDOWN),
			// Every file a file names is there.
			namedAndMissing: Object.fromEntries(BASEHALF_AGENT_SKILL_FILES.map(file => [file.name, baseHalfAgentSkillNamedFiles(file.text).filter(name => !names.includes(name))])),
			// Each file names `SKILL.md`, where the rest of the skill is.
			nameTheEntry: BASEHALF_AGENT_SKILL_FILES.slice(1).map(file => baseHalfAgentSkillNamedFiles(file.text).includes('SKILL.md')),
			// A link inside code is text, and a path, an address, or a name with a space, a fragment, or a leading dot names no file of the folder.
			named: baseHalfAgentSkillNamedFiles([
				'A [note](a.md) and a link of a note: `[my file](my%20file.md)`.',
				'',
				'```',
				'[b](b.md)',
				'```',
				'',
				'[c](../c.md), [d](https://d.md), [e](e%20f.md), [g](.g.md), [h](h.md#part), ![i](i.png), [a again](a.md)'
			].join('\n'))
		}, {
			namedBySkill: ['worlds.md', 'boards.md', 'running.md'],
			namedAndMissing: { 'SKILL.md': [], 'worlds.md': [], 'boards.md': [], 'running.md': [] },
			nameTheEntry: [true, true, true],
			named: ['a.md', 'i.png']
		});
	});

	test('tells agents how a world is written and built in `worlds.md`, with an example BaseHalf\'s own reader reads, outside `SKILL.md` and the launch instruction (worlds, "The command for agents")', () => {
		const section = BASEHALF_AGENT_WORLDS_SECTION.join('\n');
		const reading = readBaseHalfWorld(BASEHALF_AGENT_WORLD_EXAMPLE);
		assert.deepStrictEqual({
			held: BASEHALF_AGENT_SKILL_WORLDS_MARKDOWN.includes(section),
			inSkill: BASEHALF_AGENT_SKILL_MARKDOWN.includes(section),
			// A reader of this file alone learns where a board is.
			namesTheFileOfBoards: section.includes('An object may also be a circuit board (see Boards, in [boards.md](boards.md))'),
			inTheLaunchInstruction: BASEHALF_AGENT_SHARED_SECTIONS.join('\n').includes('.world.json'),
			exampleErrors: reading.errors,
			exampleSteps: reading.world?.objects[0].steps.map(step => step.do),
			// Every operation the reader takes is told, the choices of edges, and the three forms of the command.
			untold: ['`box`', '`cylinder`', '`cone`', '`sphere`', '`torus`', '`extrude`', '`revolve`', '`hole`', '`fillet`', '`chamfer`', '`shell`', '"check"', '"picture"', '"export"', '"between"', '"around"', '"along"', '"near"', '.inside.', '.rim', 'selected: "world"', 'it has the list `objects` in place of `object`',
				// What agents who built parts from this text alone asked for.
				'"count"', '"mirror"', '"regular"', '"path"', '"turn"', '"set"', '"vary"', '"gaps"', '"board"', '"section"', '"hide"', '"faces"', '"tolerance"', '`pieces`', 'both names', '"shared": ["sizes.world.json"]', 'A name is a parameter once', '`.dxf`', '"thin": 1.2', '`density`', '`unweighed`',
				// What lies between the poses of a vary (worlds, "Between the poses", D172).
				'`limits`', '`okUntil`', '`okFrom`', '`least`', '`refined`', '"within": 0.001', 'how far a lid opens before it touches the stop', 'how near it passes the plug',
				// What an agent who built a sensor in a hinged case from this text had to guess (D176): that every pair that moves is searched,
				// what is said where the search stopped short, the part of a board named, the leads under a board, how a name in `gaps`
				// reaches faces and how one face is named, where `thin` lists its walls, and which way a turn goes.
				'whether or not you name them', 'tells nothing but a pass', '`unrefined`', '`unsearched`', 'at most 400 builds', 'at most 1,000 times',
				'`pcb.J2`', '`pcb.J2-leads`', '`pcb.board`', 'such a name is one `gaps` takes', '"leads": 3', '"leads": 0', '1.5 mm long', 'IPC J-STD-001', '`J2-leads.end`',
				'a face that two steps made together has the names of both', '`base.stop.side.3`', '"faces": "base"',
				'one list at its top and not under each object', 'At most 20 walls of an object', '`thinWalls`',
				'A positive angle about `x` takes `+y` towards `+z`', '"around": "-x"',
				// What an agent who wrote "M2.5 self-tapping screws, 2.1 mm pilot holes" by hand could not ask for (D178): holes by
				// what goes in them, the sizes the report gives them, fasteners by their standards and where they stand, the thread
				// that is no interference, and the two forms of the command that say what they are.
				'"clearance": "M3"', '"series": "fine"', '"tap": "M3"', '"pilot": "M2.5"', '"insert": "M3"', '"M3x4"', 'ISO 273', '"counterbore": "ISO 4762"', '"sink": "ISO 10642"',
				'"hole": { "clearance": "M3"', '{"hole": "M3"}', '"fastener": "M3x10 ISO 4762"', '"M3x10 ISO 10642"', '"M3 ISO 4032"', '"M3 ISO 7089"', '"M3x10 standoff"',
				'`z = 0` is the face of the part it goes in from', '`at` the `from` of its hole', 'weighs as steel', 'which is no interference', 'past the floor of its hole',
				'{"fastener": "M3x10 ISO 4762"}',
				// Gears and racks by their standard, and that their teeth do not yet hold a ratio in a run (D198).
				'"gear": { "module": 1, "teeth": 20, "width": 10, "bore": 5 }', '"rack": { "module": 1', 'hold their ratio through their teeth in a run', 'a motor\'s current through drawn gears reads high',
				// What a person sees of a world in its view, and the joint a parameter with a range is (D181).
				'is a joint', '"open": { "value": 0, "range": [0, 110] }', 'moves a joint with its slider', 'Write', 'hide an object or see through it', 'a section', '`"vary": "open"`, the name alone']
				.filter(word => !section.includes(word)),
			holdsWithoutAWorkspace: BASEHALF_AGENT_SKILL_MARKDOWN.includes('a note\'s `upstream` list and about worlds and boards applies')
		}, {
			held: true,
			inSkill: false,
			namesTheFileOfBoards: true,
			inTheLaunchInstruction: false,
			exampleErrors: undefined,
			exampleSteps: ['box', 'fillet', 'fillet', 'shell', 'cylinder', 'extrude', 'fillet'],
			untold: [],
			holdsWithoutAWorkspace: true
		});
	});

	test('gives the ATmega2560\'s pins on its TQFP of 100 pins, each pad once, as its datasheet\'s pinout numbers them (board running, "The ATmega2560", D183)', () => {
		const section = BASEHALF_AGENT_RUNNING_BOARD_SECTION.join('\n');
		const start = section.indexOf('"pins": { "PG5": 1');
		const pins: Record<string, number | number[]> = JSON.parse(`{${section.slice(start, section.indexOf('}', start) + 1)}}`).pins;
		const pads = Object.values(pins).flat().sort((a, b) => a - b);
		// Figure 1-1 of the data sheet, side by side: pads 1 to 25 down the left, 26 to 50 along the bottom, 51 to 75 up the
		// right, and 76 to 100 along the top.
		const run = (letter: string, from: number, to: number) => Array.from({ length: Math.abs(to - from) + 1 }, (_, index) => `P${letter}${from < to ? from + index : from - index}`);
		const byPad = ['PG5', ...run('E', 0, 7), 'VCC', 'GND', ...run('H', 0, 6), ...run('B', 0, 7), 'PH7', 'PG3', 'PG4', 'RESET', 'VCC', 'GND', 'XTAL2', 'XTAL1',
			...run('L', 0, 7), ...run('D', 0, 7), 'PG0', 'PG1', ...run('C', 0, 7), 'VCC', 'GND', ...run('J', 0, 6), 'PG2', ...run('A', 7, 0), 'PJ7', 'VCC', 'GND',
			...run('K', 7, 0), ...run('F', 7, 0), 'AREF', 'GND', 'AVCC'];
		const named = Array.from({ length: 100 }, (_, index) => Object.entries(pins).find(([, pad]) => pad === index + 1 || (Array.isArray(pad) && pad.includes(index + 1)))?.[0]);
		assert.deepStrictEqual([pads, named], [Array.from({ length: 100 }, (_, index) => index + 1), byPad]);
	});

	test('tells agents how a board is written, routed, and checked in `boards.md`, with an example BaseHalf\'s own reader reads, outside `SKILL.md` and the launch instruction (boards, "The command for agents")', () => {
		const section = BASEHALF_AGENT_BOARDS_SECTION.join('\n');
		const reading = readBaseHalfBoard(BASEHALF_AGENT_BOARD_EXAMPLE, testFootprints);
		assert.deepStrictEqual({
			held: BASEHALF_AGENT_SKILL_BOARDS_MARKDOWN.includes(section),
			inSkill: BASEHALF_AGENT_SKILL_MARKDOWN.includes(section),
			// How a board is run is in `running.md`.
			runInIt: BASEHALF_AGENT_SKILL_BOARDS_MARKDOWN.includes(BASEHALF_AGENT_RUNNING_BOARD_SECTION[0]),
			inTheLaunchInstruction: BASEHALF_AGENT_SHARED_SECTIONS.join('\n').includes('.board.json'),
			exampleErrors: reading.errors,
			exampleParts: reading.board?.parts.map(part => part.name),
			exampleNets: reading.board?.nets.map(net => net.name),
			// What a board file holds, what the check finds and what the report says is there, and the forms of the command with their options.
			untold: [
				'`outline`', '`rules`', '`holes`', '`footprint`', '`pins`', '"pads"', '`open`', '"place": false', 'about the origin', '(its radius)', 'mirrored from left to right',
				// The least gap between two holes (boards, "The board file", D169).
				'`holeGap` (the least gap between the walls of two drilled holes, 0.25', 'two holes of one footprint are not held to it', 'two holes are nearer than `holeGap`',
				'datasheet', 'pin 1 is the upper pad of the left row', 'changes nothing of the footprint',
				'"check"', '`connected`', '`clear`', '`wide`', '`inside`', '`parts`', '`findings`', '`box`', '`places`', '`unconnected`',
				// A net that could not be routed within the rules, and that the router's copper is held to them (boards, "Drawing the copper", D188).
				'`routed`', 'You cannot move a trace', 'holds every trace and via the router draws to the board\'s rules', 'is not one to chase',
				'the pins it could not join', 'where it was stopped', 'It needs 0.052 mm more room there', 'by at least that much', 'a smaller width',
				'the router found no way between the pins it names',
				'"picture"', '"side": "bottom"', '"size"', '"region"', '"nets": true', 'scale bar',
				'"export"', 'F_Cu.gbr', 'F_Mask.gbr', 'F_Paste.gbr', 'F_SilkScreen.gbr', 'Edge_Cuts.gbr', 'drill-L1-L2.drl', 'drill_npth.drl', 'parts.csv', 'positions.csv', '`Rotate`',
				'`shared`', '`body`', '"footprint": "soic8"', '`pin1`', '`pitch`', '`padBox`', '`read`', '"footprints": true', '`pieces`',
				// What of an open board agents see selected (boards, "What agents see selected").
				'selected: "board"', '`part`', '`net`', '`pin`',
				// Where the board file says its thickness, how the pieces of a footprint's name follow one another, and two pads of one pin.
				'Two pads may have one `pin`', 'pieces follow one another', 'a field of its own beside `outline`',
				// Footprints from KiCad files and a board written out for KiCad (boards, "Footprints from KiCad files" and "A KiCad board").
				'KiCad footprint file', '`.kicad_mod`', 'from its maker, a library site, or KiCad\'s own library', 'keep it in the workspace', '"footprint": "parts/usb_c.kicad_mod"',
				'{ "file": "parts/usb_c.kicad_mod", "overEdge": true }', 'KiCad 5 to 10', 'a pad without a number is in no net', 'the line of the footprint file', 'Do not change a maker\'s file',
				'{"footprint": "parts/usb_c.kicad_mod"}', '`left`', 'the drawing in the maker\'s datasheet', 'before you connect the part',
				'"out": "kicad/main.kicad_pcb"', '`.kicad_pcb`', '`main.kicad_pro`', 'KiCad 8, 9, and 10 open it', 'more than two layers', 'not `ok` too', 'connections to make', 'fabrication layer',
				// Pours (boards, "Pours").
				'`pours`', '"pours": [{ "net": "GND", "side": "both" }]', 'ground plane', 'the usual is the bottom as a plane that carries ground', '`clearance`', 'four spokes', '`"thermal": false`', '`width` (0.25)', 'island', '`outline`', 'in the order of the list',
				'adds copper and replaces no trace', '`unreached`', 'Such a pad is no finding', '`area`', '`islands`', '`removed`', 'under the traces', 'the pours with it', 'KiCad\'s zones',
				// A net carried by its pour (boards, "A net carried by its pour", D177): when and how ground is carried, and what the report says then.
				'"pours": [{ "net": "GND", "side": "bottom", "carries": true }, { "net": "GND", "side": "top" }]', '`"carries": true`', 'the router leaves that net out', 'a via beside it',
				'the nearest place that keeps every rule', 'gets its via after the pours', 'Carry ground whenever the board has a ground plane', 'a net is carried by one pour, and a side carries one net',
				'`carried`', '`byPour`', '`byVias`', 'not in the report\'s `vias` and `copperLength`', '`noRoom`', '`alone`', '`apart`', 'a `region` to picture',
				'no connection to the zones of that side',
				// The lines printed beside the parts, a light's mark, and the name of a footprint file's footprint in the list of parts (boards, "Printed lines", D171).
				'`silkWidth` (the least width of a line printed beside a part, 0.15', 'as a factory prints them', 'nearer than 0.1 mm to a pad or a hole without copper', 'or lie off the board', 'an outline may come out in pieces',
				'A light\'s cathode is the pad its footprint\'s printed lines mark', 'reads that mark as the cathode', '"pins": { "K": 1, "A": 2 }', '`led0603`', 'mark pad 2', 'The same holds for a diode',
				'`notes`', 'marks its anode\'s pad', 'puts the light in the wrong way round', 'the name a footprint file gives its footprint',
				// What an agent who built a battery sensor had to guess of the board (boards, D175): the TQFP of the ATmega328P, a piece
				// beside the others, how each kind of footprint is numbered, a pin on several pads, two spokes, the net classes of the
				// KiCad project, and the folder of a picture.
				'`tqfp32` (the TQFP of 7 by 7 mm that the ATmega328P comes in)', 'changes nothing beside the name\'s other pieces', '`w` or `h` alone sets both',
				'How the pads are numbered', 'A package with pads on four sides', 'A header of two rows (`pinrow6_rows2`) is numbered across', '`"rotate": -90`',
				'"pins": { "MISO": 1, "VCC": 2, "SCK": 3, "MOSI": 4, "RST": 5, "GND": 6 }', '"GND": [3, 5, 21]', 'It is one pin', 'which `unconnected` lists',
				'four spokes where they have room and at least two, or none',
				'KiCad\'s check asks two', 'a net class for each width a net asks', '`main.kicad_dru`', 'The folder of `out` is made where it is not there',
				'an answer with an `error` is never `ok`',
				// The rules of the copper a run holds to its current, the pitch of the names with leads, pads of two pins that meet, and a
				// route the router refuses before it draws anything (boards, D191).
				'`copper` (the thickness of the copper of both sides, 0.035', 'unless you order 2 oz, 0.07', '`rise` (the most the copper may warm above the air at its current, 10',
				'`to220` has its leads 2.54 mm apart in holes of 1.1 mm', 'as JEDEC\'s TO-220AB', '`ssop14` to `ssop28` are the SSOP of 5.3 mm at 0.65 mm', 'is refused with the two pins',
				'may refuse a route before it draws anything', 'that route alone is left out', 'the one it could not reach is left out and the finding stands at it', 'every other net is drawn',
				'put the signal on a pin with room around it',
				// The schematic BaseHalf draws from the parts and nets, the command that writes it, and what pointing in it records (the schematic, D194).
				'### The schematic', 'BaseHalf draws each board\'s schematic from its parts and nets', 'you write nothing for it', 'IEC 60617', 'power on top, ground at the bottom, and its ports in order',
				'power and ground are flags at each pin', 'joined by labels of its name', 'the Schematic of Card Detail', 'which nets are high', 'each part\'s current under the pointer',
				'"schematic": "main.board.json", "out": "main.png"', 'an `out` that ends in `.svg` as SVG', 'It builds no copper', '`symbols`', 'what each part was drawn as', 'the `box` of its symbol',
				'"region": [x1, y1, x2, y2]', 'The same board gives the same file', 'view: "schematic"', 'and no `point`', 'change the nets or the parts, not a place on the board',
				// What the sorter and the balancing robot found the engine doing wrong (D195).
				'`U4.GND (pad 13)`', '"time": 120', 'the copper it drew is kept', 'a fine-pitch chip\'s own pitch', 'give the net that width'
			].filter(word => !section.includes(word)),
			// The example of a size that changed nothing is gone: a name of the section is one the engine reads whole.
			misleading: [BASEHALF_AGENT_SKILL_BOARDS_MARKDOWN, BASEHALF_AGENT_SKILL_RUNNING_MARKDOWN].some(text => text.includes('soic8_w5.3mm')),
			// No light of the board's text or of its run has its anode on pad 1, which its footprint marks as the cathode (D171).
			anodeOnPadOne: [BASEHALF_AGENT_SKILL_BOARDS_MARKDOWN, BASEHALF_AGENT_SKILL_RUNNING_MARKDOWN].some(text => text.includes('"A": 1, "K": 2')),
			inDescription: BASEHALF_AGENT_SKILL_DESCRIPTION.includes('`.board.json`')
		}, {
			held: true,
			inSkill: false,
			runInIt: false,
			inTheLaunchInstruction: false,
			exampleErrors: undefined,
			exampleParts: ['U1', 'C1', 'R1', 'D1'],
			exampleNets: ['5V', 'GND', 'LED'],
			untold: [],
			misleading: false,
			anodeOnPadOne: false,
			inDescription: true
		});
	});

	test('tells agents how a board is run in `running.md`, before the run of a world: its models, its chips and their firmware, the report, the currents, the buses, and logic of one\'s own (board running, "The command for agents")', () => {
		const section = BASEHALF_AGENT_RUNNING_BOARD_SECTION.join('\n');
		assert.deepStrictEqual({
			held: BASEHALF_AGENT_SKILL_RUNNING_MARKDOWN.includes(section),
			inSkill: BASEHALF_AGENT_SKILL_MARKDOWN.includes(section),
			beforeTheWorld: BASEHALF_AGENT_SKILL_RUNNING_MARKDOWN.indexOf(section) < BASEHALF_AGENT_SKILL_RUNNING_MARKDOWN.indexOf(BASEHALF_AGENT_RUNNING_WORLD_SECTION.join('\n')),
			inTheLaunchInstruction: BASEHALF_AGENT_SHARED_SECTIONS.join('\n').includes('`firmware`'),
			untold: [
				// Running a board (board running, "The command for agents").
				'`model`', '"supply"', '`regulator`', '`resistor`', '`button`', '`led`', '`atmega328p`', '`attiny85`', '`clock`', '`firmware`', 'no compiler',
				'"between": [1, 3]', '"volts": 3.3', '"run"', '"for": 2', '"press"', '`serial`', '`lights`', '`nets`', '`conflict`', '`floating`', '`no power`', '`unknown`', '`no resistor`', 'not whether that is what was wanted', '"rises": 0', '`presses`', '`unsettled`',
				// The buses, the serial input, and what the chip measures (board running, "The buses").
				'"is": "i2c"', '"address": 72', '`registers`', '"0x48"', 'halve it', 'sets a pointer to a register', '`devices`', '`written`', '`transfers`', '`acknowledged`', '`acks`', '`spi`', '`no pull-up`', '`not on the bus`', '`same address`', 'toggling pins is not decoded', '"serial": [{ "at": 0.2, "text": "on\\n" }]', '`serialIn`', '`taken`', '"analog": { "U1.PC0": 1.65 }', 'reads 337 of 1024', '`note`', 'that is no finding',
				// Logic of one's own (board running, "Logic of one's own").
				'"is": "clock"', '"is": "logic"', '`netlist`', 'write_json', '@yowasp/yosys', 'runYosys', '`led_i`', 'no synthesizer', 'unknown until it is reset', 'A latch', '"watch": ["LED", "U3.count"]', '`watched`', '"seconds": 0.01', 'first rises after half a period', 'sees the old level',
				// The currents of a run (board running, "The currents of a run").
				'works out its currents', 'at rest', '"4k7"', '"0R"', 'its ohms in `value`', 'Name a light\'s colour', 'taken as red', '`volts` (its forward voltage at 20 mA)', '`watts`', '`0603` 0.1',
				'`capacity`', '`dropout`', '`quiescent`', '`sot23_5` 0.54', '0.1 ohms', 'carries no current', 'typical figures', '`currents`', '`supplies`', '`average`', '`hours`', '`pins`', 'to three figures',
				'`over rating`', 'A resistor of at least 150 ohms in series with D1 keeps it at 20 mA.', 'above 40 mA', 'above 200 mA', 'is a `note` beside the pin, not a finding', 'comparing two designs', 'firmware that sleeps lasts longer',
				'reads the voltage of its net', 'between 0.3 and 0.6 of the supply', '`notModelled`', 'in place of what the circuit gives it',
				// What a trial of an agent found in the currents (board running, D170): lights by their current and their curves, set, a sensor,
				// a regulator's enable, a USB-C sink, a chip's supply against its clock, and that pins are trusted.
				'while it carries 1 mA or more', '`dim`', 'conducts gradually', '| red, orange, amber | 1.74 V | 1.83 V | 2.0 V |', '| blue, white | 2.57 V | 2.80 V | 3.3 V |', '| infrared | 1.04 V | 1.12 V | 1.2 V |',
				'work a resistor out by hand', '66.5 ohms', 'a true green of indium gallium nitride is given by its datasheet\'s forward voltage, as `"volts": 3.2`', '"set": { "ldr": 200000 }', '"ohms": "ldr"', '"parameters": { "ldr": 5000 }', '"set": { "cells": 2.4 }',
				'33.5 at 3.3 V', 'an `attiny85` 0.125 mA', '3 mA at 8 MHz and 3 V', '"enable": "EN"', 'a typical LDO\'s 1.5 V where you give none', 'tie it to `VIN`', '"cc": ["CC1", "CC2"]', 'its Rd of 5.1 kilohms', '`no pull-down`', 'one way round of the plug',
				'`low supply`', '2.7 V at any clock up to 10 MHz', '3.78 V at 16 MHz', 'never holds `pins` against a datasheet', 'Check every name in `pins`',
				// The figures held against the makers' datasheets (board running, D173): a pin's resistance, a nitride light, a regulator's
				// dropout in proportion to its current, its heat by its package and the air, a sink's Rd as a whole, and a supply above 5.5 V.
				'35 ohms at 3 V and below', '9.6 mA at 16 MHz', '0.18 V for blue', 'carries 3.6 mA', 'from its dropout line, a voltage at a current', 'it drops in proportion to its current',
				'From one lithium cell of 3.5 V a typical LDO of 3.3 V holds its output', '`junction`', '`dropoutLeast`', 'as an AMS1117\'s 1.1 V', 'with 25 °C around it', '"ambient": 60', 'the whole resistance from the pin to the ground', '"ccDetects": true',
				'a chip\'s supply above 5.5 V and within 6 V',
				// A part's figures are its own (board running, "Part files" and "Typical figures and a part's own ratings", D196).
				'**A part\'s figures are its own, from its datasheet.**', '`figures`', '`assumed`', '`unchecked`', 'No named part stands in for yours',
				'**A part file** holds one real part\'s figures', '"model": { "file": "parts/AMS1117-3.3.part.json" }', 'with a place in `from` for every figure of `model`',
				'a figure given in both is an error', 'its package against the footprint', 'leave it out, and the report says it was assumed',
				// What an agent who built a battery sensor had to guess of its run (board running, D175): every model with what it
				// draws, what `clock` and `hours` are, the span of a frequency, bytes of the chip's hardware, the time of a finding
				// before the run, and the serial receiver.
				'Every model, the pins it needs, what it takes, and the current it draws', '| `i2c` | `SDA`, `SCL`, `VCC`, `GND`, and the pins of its `address`, `battery`, and `outputs` | `address`, `registers`, `pointer`, `senses`, `multiple`, `hertz`, `ready`, `resets`, `body`, `amps`, `notRun`; for a part that keeps time `counts`, `crystal`, `battery`, `outputs`, `alarms`, `time` | 1 mA |',
				'| `logic` | `VCC`, `GND`, and the ports of its netlist you name | `netlist`, `top`, `amps` | 1 mA |', '"amps": 0.0001', 'errs toward a battery that lasts less',
				'the frequency the chip runs at on the board', 'runs with all of its timing scaled by the ratio', 'sends at half its baud (4807 for 9600)',
				'`from` and `to`', 'reported as bytes', 'with a `note` that says how many bytes went out on it', '0 for what is so before the run begins',
				'the serial receiver is on and its pin, `PD0`', 'what is left after the run is its `charge` in the report',
				// The ATmega2560 (board running, "The ATmega2560", D183): the chip, its pins on its TQFP of 100 pins to copy, its
				// serial ports and `pin` of a text, firmware above 128 KB, its figures, and how firmware is built.
				'| `atmega328p`, `attiny85`, `atmega2560` |', 'firmware larger than 128 KB runs', '`tqfp100`',
				'"VCC": [10, 31, 61, 80], "GND": [11, 32, 62, 81, 99]', '"PK0": 89, "PF7": 90', '"AREF": 98, "AVCC": 100', 'put `AVCC` on the supply\'s net',
				'USART3 `PJ0`, `PJ1`', '`OC4C` `PH3`, `PH4`, `PH5`', '"pin": "U1.PJ0"', 'by its sending pin', '`PF0` to `PF7` and `PK0` to `PK7` (its channels 0 to 15)',
				'on an `atmega2560` I2C is `PD1` (SDA) and `PD0` (SCL)', '20.3 mA at 16 MHz at 5 V', '36 on an `atmega2560`', '800 mA on an `atmega2560`',
				'an `atmega2560` 4.5 V at any clock up to 16 MHz', 'a group of an `atmega2560`\'s pins that sinks or sources more',
				'`arduino-cli compile --fqbn arduino:avr:uno --output-dir build sketch`', '`--fqbn arduino:avr:mega` for the `atmega2560`', '`build/sketch.ino.hex`, not `sketch.ino.with_bootloader.hex`',
				'An `attiny85` needs a core of the command line for it, which you install yourself', '`arduino:avr:uno` and `arduino:avr:mega` build for 16 MHz', 'above 200 mA (800 mA on an `atmega2560`)',
				// The RP2040 (board running, "The RP2040", D208): the chip and its flash, its supplies and its regulator, its pins on its
				// datasheet's land pattern to copy, how its firmware is built, and the Arduino core's pins of its ports and buses.
				'| `rp2040` |', '| `flash` |', '`atmega328p`, `attiny85`, `atmega2560`, and `rp2040`, one on a board', 'no other chip runs', '{ "is": "flash", "bytes": 2097152 }', '`no flash` at `U1.QSPI_CSn`',
				'join `VREG_VOUT` to `DVDD`', '`U1/VREG`', '`qfn56_p0.4mm_w7.95mm_pw0.2mm_thermalpad3.2mmx3.2mm`', '"GND": "thermalpad"', '"QSPI_CSn": 56', '"GPIO29": 41',
				'`arduino-cli compile --fqbn rp2040:rp2040:generic --output-dir build sketch`', '`build/sketch.ino.uf2`', '"pin": "U1.USB_DP"', 'on an `rp2040` I2C is `GPIO4` (SDA)',
				'`GPIO26` to `GPIO29` against `ADC_AVDD`', 'waits for good',
				// What a chip does of itself and USB as the run's host reads it (board running, "What a chip does of itself", "USB", D212).
				'`clock`, `firmware`, `eeprom`, and `fuses` (below)', 'sets its brown-out detector at 1.8, 2.7, or 4.3 V', '1024 bytes on an `atmega328p`, 512 on an `attiny85`, and 4096 on an `atmega2560`', 'every byte 0xFF at the start of a run',
				'`build/sketch.ino.eep`', 'its upload writes only the program memory', '`"eeprom": "build/sketch.ino.eep"`', 'keeps its Arduino core\'s `EEPROM` in its flash',
				'114.2 kHz on an `atmega328p`, 120.1 on an `attiny85`, and 122.4 on an `atmega2560`', '`WDTO_2S` resets an `atmega328p` 2.296 s after its last `wdt_reset()`',
				'`chip.resets`', '`{ "at": 2.295916, "cause": "watchdog" }`', 'MCUSR says WDRF', 'set `MCUSR = 0` and call `wdt_disable()` first in `setup()`',
				'`chip.notRun`', 'a plain Arduino sketch on an AVR chip uses none', 'SLEEP goes on to the next instruction', 'turning it off with `ACD` is no use of it',
				'its USI, timer 1 from its PLL and its dead time', 'its second core, deep sleep and the dormant state, USB as a host', 'the Arduino core sets 1.15 V for 200 MHz, which is said',
				'`rp2040.rebootToBootloader()` starts the boot ROM\'s USB boot', '`2e8a:0003` "RP2 Boot"', '`watchdog_caused_reboot()`',
				'100 ms after the firmware connects its pull-up, a reset of 50 ms, 10 ms after it, and a request each millisecond', 'every power of two of milliseconds not above its `bInterval`',
				'The report\'s `usb` lists each device that attached for 100 ms', '`keys` of a keyboard by their names', '`consumer` usages (`Volume Increment`, `Volume Decrement`, `Mute`)',
				'a mouse\'s `buttons` and `moves`', 'send the next only when `tud_hid_ready()`', 'A run never hangs', 'the finding `stopped`', '`stopped` (the run could not go on, below)',
				// A MOSFET's heat in the report and the copper of each net held to its current (board running, D191).
				'a regulator, and a MOSFET, which also has `junction`', 'a MOSFET whose heat puts its junction above its `junction`', 'the copper of a net too narrow for its current',
				'by the curves of IPC-2221 for an outer layer', '1 A needs 0.3 mm, 3.33 A 1.58 mm, 10 A 7.2 mm', 'with `"copper": 0.07`, half of each', 'A net is as wide as its `width` at each pin',
				'its narrowest cross-section within 5 mm of the pin on both sides together', 'the run builds the board once', '`over rating` once for the net', 'the width it needs, the width it has',
				'join its pads solid (`"thermal": false`)', 'order thicker copper and say so in `"copper"`', 'as the drain of a TO-220 between its gate and its source',
				// Parts of registers on both buses, sensor chips by their register maps, and the SSD1306 (board running, "The buses", D207).
				'| `spi` | `MOSI`, `MISO`, `SCK`, `VCC`, `GND`, and its select, `CS` |', '| `ssd1306` |', '"address": { "pin": "AD0", "low": "0x68", "high": "0x69" }', '`"only": "read"`', '`multiple`',
				'`modes`', '`wrong mode`', 'SPI.beginTransaction(SPISettings(1000000, MSBFIRST, SPI_MODE3))', '`hertz` is the fastest clock its datasheet gives', '`ready`', '`resets`',
				'**A sensor chip** is such a part with `senses`', '"model": { "file": "parts/MPU-6050.part.json" }', 'The run knows no part of a bus by its name', '{ "by": "AFS_SEL", "is": [16384, 8192, 4096, 2048] }',
				'changes its readings from then on', 'a noise of its density drawn the same for the same request', 'one reading of them all', '"sense": { "U2": { "acceleration": ["sin(30)", 0, "cos(30)"]',
				'reads 0 until the firmware wakes it', '**An SSD1306**', '"model": { "is": "ssd1306", "bus": "i2c", "address": 60 }', 'send `8Dh`, `14h` before `AFh`', 'the board view and the schematic draw its pixels there',
				'"pictures": [{ "part": "U5", "at": 0.5, "out": "oled.png" }]', 'on SPI its `select` and `selected`', 'the `mode` it last sent in', '`capacitor`, `inductor`, `i2c`, or `spi` (a sensor chip, below)',
				// Every sensor given what it reads over time in one form, and the air over time (board running, D210).
				'**Every sensor takes what it reads over time, in one form**', '"RV1": { "wiper": "0.5 + 0.4 * sin(36 * t)" }', '"ENC1": { "cycles": "20 * t" }', '"U5": { "moisture": "60 - 2 * t" }',
				'each quarter of a cycle an edge at its own time', 'The report has `given`', 'needs no part that stands in for it', '`"ambient": "20 + 0.01 * t"`', '`sense` gives every sensor what it reads over time', 'a sensor of `temperature` reads what the run works out',
				// Registers as wide as their datasheets print them, the pointer after a register, and a part that keeps time (board running, D213).
				'"address": { "pins": ["A2", "A1", "A0"], "low": "0x18" }', '`"bytes": 2`', '`{ "bits": 0, "only": "clear" }`', '`"stays"` stays', '`"wraps"`', '`first` is the seconds from its power to its first reading',
				'`shift`', '`notRun`', '**A part that keeps time**', '`counts`', '`[[2, 0, 40], [3.5, -40, 85]]`', 'so firmware counts its 1 Hz with an interrupt', 'A coin cell is a `supply` with its `capacity`',
				'`"time": { "U3": "2024-02-28T23:59:50" }`', 'as if set the day before', 'its `clock`', 'the `spread` of its `ppm` over the run'
			].filter(word => !section.includes(word))
		}, { held: true, inSkill: false, beforeTheWorld: true, inTheLaunchInstruction: false, untold: [] });
	});

	test('tells agents how a world runs in `running.md`, after the run of a board: its joints, the actuators of its boards, drives, senses, controls, a run in the view, and the command\'s run, with examples the readers read (world running, D182, D184)', () => {
		const body = BASEHALF_AGENT_SKILL_RUNNING_MARKDOWN;
		const section = BASEHALF_AGENT_RUNNING_WORLD_SECTION.join('\n');
		const world = readBaseHalfWorld(BASEHALF_AGENT_RUNNING_WORLD_EXAMPLE);
		// The example's parts on a board of their own, with the headers of the library as rows of pads.
		const headers = (name: string) => {
			const row = /^pinrow(\d+)$/.exec(name);
			return row ? { pads: Array.from({ length: Number(row[1]) }, (_, index) => ({ pin: String(index + 1), at: [index * 2.54, 0] as const, size: [1.5, 1.5] as const, round: 0.75, rotate: 0, drill: [1, 1] as const, corners: undefined })), holes: [], lines: [], body: undefined, overEdge: false } : testFootprints(name);
		};
		const board = readBaseHalfBoard(`{ "board": 1, "outline": { "rect": [70, 44] }, "parts": [${BASEHALF_AGENT_RUNNING_BOARD_PARTS}] }`, headers);
		assert.deepStrictEqual({
			held: body.includes(section),
			inSkill: BASEHALF_AGENT_SKILL_MARKDOWN.includes(section),
			afterTheBoardRun: body.indexOf(section) > body.indexOf(BASEHALF_AGENT_RUNNING_BOARD_SECTION.join('\n')),
			inTheLaunchInstruction: BASEHALF_AGENT_SHARED_SECTIONS.join('\n').includes('"drives"'),
			worldErrors: world.errors,
			drives: world.world?.drives?.map(drive => [drive.joint, drive.per]),
			senses: world.world?.senses?.map(sense => [sense.part.part, sense.is, sense.is === 'closed' || sense.is === 'wiper' || sense.is === 'cycles' ? sense.text : (sense as IBaseHalfWorldBodySense).object]),
			surface: world.world?.objects.find(object => object.surface)?.surface,
			parcel: world.world?.objects.find(object => object.name === 'parcel')?.moves,
			controls: world.world?.controls?.map(control => control.object),
			boardErrors: board.errors,
			models: board.board?.parts.map(part => part.model?.is),
			// Joints, the models with their fields and defaults, drives, what an end does, senses, controls, the command, and its report.
			untold: [
				'"range"', 'has no ends', '720 for two turns', '"carriage": "x + 12"', 'connector its wires plug into', 'the connector of its coils has no model', '`between`',
				'`motor`', '`bridge`', '`stepper`', '`servo`', '`mosfet`', '`potentiometer`', '`encoder`', '`volts` 6', '`rpm` 200', '`stall` 1', '`noLoad` 0.1', '`seconds` 0.05',
				'`ohms` 0.18', '`diodeVolts` 0.8', '`steps` 200', '`microsteps`', '`rated` 1.7, its rated amperes a phase', 'a higher `VM` keeps its torque to a higher speed', '`pulse` [544, 2400]', '`angle` 180', '`speed` 0.1', '`volts` 2.5', '`wiper` 0.5',
				'Give each part its own figures from its datasheet, in its model or in its part file', 'the board needs a `supply`', 'as the DRV8833 does', 'both high brake', 'by a typical step driver\'s table, the A4988\'s', 'EN` low, as on the common carriers',
				'1472 microseconds', 'set the timer\'s mode before its compare value', 'with a `note` beside it in `currents`',
				'teeth times their pitch (20 x 2 = 40 mm)', 'by its lead (8 mm)', 'by 360 degrees', 'a joint is driven by one drive', '`stalled`', '`lost steps`',
				'home a stepper to a switch, not to the frame', '"10 <= x <= 12"', '"x > 0.5"', '`A` leads `B` going forward', 'at the very step of a stepper',
				// Its bodies under physics, actuators under load, and senses of the bodies (D193).
				'`"moves": "free"`', '`"moves": "placed"`', '`"collides": false`', 'or as water where it has neither', 'BaseHalf holds no table of materials, and `material` is no field', 'do not ask the user for figures', 'The twin comes first, and the user makes the prototype from it once it runs well', 'Tell the user what each such part is to be made from', 'never make one up to clear the note', 'in one note with each one\'s grams', 'A moving solid touches by its solid, cut into convex pieces by its own faces', 'a cap passes around what stands 0.25 mm within its skirt', 'more than 4,000 triangles, or of more than 64 such pieces, as a plate of three round holes', 'make it of several objects of fewer faces, each fixed to the first by `on`', '`"part": "pcb.M1"`, weighs that part\'s `mass`', '`friction` is 0.5, and `bounce` 0, unless given', '"gravity": [0, 0, -9810]',
				'`"surface": { "joint": "belt", "along": [1, 0, 0] }`', 'up to its friction times how hard it is pressed', 'Its ends hold by force', '`"friction": 0.05`',
				'`torque` 0.4, its holding torque', '`detent` 0.022, its detent torque', '`torque` 0.1765, its stall torque', '`rated`, the N\u00b7m its gearbox takes', 'turns slower and draws more',
				'fall back four full steps at a time', 'its rotor\'s inertia over the square of its ratio', 'by that body', 'by its load', 'the belt slips under it by its friction',
				'"touch": "binFloor"', '`"accelerometer"`', '`"gyroscope"`', '`"distance"`', '`"force"`', '`every`', '`delay`', '`noise`', '`bias`',
				'`objects` in the report', '`contacts` has each pair', '`notes` say what the run made of the files', 'a gearbox `over rating`', 'a millisecond at a time',
				// The bodies, the sensors, the bridges, and the report of D195.
				'is fixed to the body of the object it is on', '"pairs": [{ "objects": ["box", "endStop"], "friction": 0 }]', 'what lies on its top', 'touches it by a side or has left it',
				// A belt's top and Coulomb's two coefficients in the solver (D205).
				'holding it with its static friction and letting it slip with its dynamic one beyond', 'what rides it, its surface, and its motor move as one', 'its sides standing with their friction as a frame\'s',
				'as a belt and its roller: a belt\'s surface is its shaft where it drives one',
				// Joint friction, the rotor between two bodies, contacts as they are, and a run that leaves physics (D209).
				'Coulomb\'s law at the joint', 'A driven joint\'s friction is a load its actuator carries', '`"roller": { "value": 0, "friction": 0.01 }`',
				'the two keep their angular momentum', 'the belt\'s static friction holds it against the plate, pressing it with about half what the sliding belt did',
				'from 0 for two that touch at the start', 'how fast the two closed along the line of their contact at its point as they first touched', 'as its mean over 10 ms',
				'`unphysical`', 'The run has left physics there, so it stops',
				'some micrometres under a body\'s weight', 'catches on the second\'s edge', '`AIN1`, `AIN2`, `AOUT1`, `AOUT2`', 'what the bridge\'s diodes carry on', 'held, its shaft turning less than a tenth of a degree in 0.2 s',
				'**An analog sensor** is a part of its own', 'GP2Y0A41SK0F', 'ADXL335', '"model": { "file": "parts/ADXL335.part.json" }', 'the run knows no sensor by its name', '`"curve"`', '"output": "XOUT"', 'it reads what it reads at the start', 'do not write a sensor as one',
				'the centre of its mass', 'its `turn` at the end', '`mass` in grams', 'each its centre and its turn, six numbers', '2001 at most', '"pictures": [{ "at": 2.5', 'not what speeds up its motor\'s own rotor',
				'"controls"', 'by the object or by the part', 'its actuators are free',
				// A press is a finger, a person's hand, what the world does not model given, and a part sensed for each thing it reads (world running, D210).
				'is pressed as a finger presses it', '`"closed": "k <= -2"`', '`"in": 0.04`', 'A key too stiff for the finger does not close', '**A person\'s hand.**', '"move": "knob", "by": 360, "in": 1',
				'"push": "box", "point": [0, 0, 10], "force": [0, 2, 0]', 'a person\'s strength, 40 N where the hand holds', '2.4 N\u00b7m at the end of a lever of 60 mm', '"point": [55, 0, 3]', 'a weak adult pulls some 100 N with one hand', 'the 11 N a push button should resist', 'not with a second board of servos', 'when it `reached` its target or `stalled`',
				'**What the world does not model**', '"sense": { "pcb.U5": { "moisture": "40 - 0.02 * t + 3 * water" } }', '`"ambient": "20 + 5 * sin(t / 86400 * 360)"`', 'and given too it is refused',
				'`"senses": "moisture", "unit": "%", "curve": [[0, 2.95], [100, 1.40]]`', '`temperature`, of the body of heat it is on, `"body": "hotend"`', 'its unit over the word `given`', 'a probe of moisture or of light included',
				'A part is sensed once for each thing it reads', 'an IMU has both', '(`pcb.U2.acceleration`, `pcb.U2.rotation`)', 'each edge comes at its own time', 'the air around every board, a number or an expression of `t`',
				// A sensor chip set by the senses of the bodies, and a display on a face of an object (world running, D207).
				'A sensor chip on a bus', '"axes": [[0, -1, 0], [1, 0, 0], [0, 0, 1]]', 'a sense of a chip with `every`, `delay`, `noise`, `bias`, `output`, or `axis` is refused', '**Displays.**',
				'"displays": [{ "object": "case", "part": "pcb.U5", "face": "shell.+z", "size": [21.74, 10.86] }]', '{ "at": 2, "part": "pcb.U5", "out": "frames/screen.png" }', 'A picture of a run draws the panel on its face with its pixels at that moment', 'a sensor chip\'s, the quantity it set (`chip`)',
				'"lights": [{ "object": "runLamp", "part": "pcb.D3" }]', 'a lamp of a board\'s `led`', 'a button that lights up', 'runs the world in its view with Run', 'press each control with the pointer on its body', 'give a light a `height`', 'turn a joint that no drive moves by its slider', 'as G-code to a printer',
				// What a person sees of heat and trails, and every serial port (D189).
				'any serial port of a board\'s chip', 'each body\'s temperature at the top of the panel', 'a flame while a heater of it is on', 'each trail drawn as it grows', 'a thread 0.4 mm wide', 'stays after Stop until Escape',
				'"run": "conveyor.world.json"', '`for`', '`press`', '"serial": [{ "board": "pcb"', '"set": { "x": 100 }', '"every": 0.05', '`"ambient"`', 'It builds no solid',
				'`joints`', '`travel`', '`moves`', 'stands still for 10 ms', '`ends`', '`left`', '`samples`', '`senses`', '`times`', '`edges`', '`presses`', '`actuators`',
				'`turning`', '`stalls`', '`fastest`', '`ignored`', '`lost`', '`no power`', 'exits with 0 only when neither the world nor a board found anything', 'the same files and request give the same report',
				'Not modelled', 'at the end of the millisecond',
				// A MOSFET's switching, junction, and heat (world running, D191).
				'`switching` 0.0000001, the seconds its drain takes to rise or fall', '`junction`, the most \u00b0C of its junction', 'its own ratings, none unless given',
				'Its heat is held as a regulator\'s', 'half the voltage it switches times its current times its `switching`, twice each period', 'a `to220` without a heat sink 62.5',
				'a junction above its `junction` is `over rating`', 'turns 0.86 W into heat, its junction at 79', '(175 for the IRLB8721)', 'with a heat sink the `watts` it lets it take'
			].filter(word => !section.includes(word)),
			inDescription: BASEHALF_AGENT_SKILL_DESCRIPTION.includes('a machine whose firmware moves its parts')
		}, {
			held: true,
			inSkill: false,
			afterTheBoardRun: true,
			inTheLaunchInstruction: false,
			worldErrors: undefined,
			drives: [['belt', 40]],
			senses: [['J4', 'touch', 'endPlate']],
			surface: { joint: 'belt', along: [1, 0, 0] },
			parcel: 'free',
			controls: ['startButton'],
			boardErrors: undefined,
			models: ['bridge', 'motor', 'button', 'button'],
			untold: [],
			inDescription: true
		});
	});

	test('tells agents how a board heats a body that a thermistor reads and a fan cools, and the trail a point leaves, with fragments the readers read (world running, D185)', () => {
		const section = BASEHALF_AGENT_RUNNING_WORLD_SECTION.join('\n');
		const headers = (name: string) => {
			const row = /^pinrow(\d+)$/.exec(name);
			return row ? { pads: Array.from({ length: Number(row[1]) }, (_, index) => ({ pin: String(index + 1), at: [index * 2.54, 0] as const, size: [1.5, 1.5] as const, round: 0.75, rotate: 0, drill: [1, 1] as const, corners: undefined })), holes: [], lines: [], body: undefined, overEdge: false } : testFootprints(name);
		};
		const board = readBaseHalfBoard(`{ "board": 1, "outline": { "rect": [70, 44] }, ${BASEHALF_AGENT_HEAT_BODIES}, "parts": [
			{ "name": "J5", "footprint": "pinrow2", "at": [0, 0], "model": ${BASEHALF_AGENT_HEAT_HEATER} },
			{ "name": "J6", "footprint": "pinrow2", "at": [0, 10], "model": ${BASEHALF_AGENT_HEAT_THERMISTOR} },
			{ "name": "J7", "footprint": "pinrow2", "at": [0, 20], "model": ${BASEHALF_AGENT_HEAT_FAN} }] }`, headers);
		const world = readBaseHalfWorld(`{ "world": 1, "parameters": { "e": 0 }, "objects": [{ "name": "nozzle", "steps": [{ "name": "tip", "do": "box", "from": [0, 0, 0], "to": [1, 1, 1] }] }], ${BASEHALF_AGENT_TRAIL} }`);
		// The object that shows a body, and the colour of a trail, in a world with a board (D189).
		const shown = readBaseHalfWorld(`{ "world": 1, "parameters": { "e": 0 }, "objects": [{ "name": "nozzle", "steps": [{ "name": "tip", "do": "box", "from": [0, 0, 0], "to": [1, 1, 1] }] },
			{ "name": "hotend", "steps": [{ "name": "block", "do": "box", "from": [0, 0, 2], "to": [10, 10, 12] }] }, { "name": "pcb", "board": "printer.board.json" }],
			"trails": [{ "object": "nozzle", "while": "e", ${BASEHALF_AGENT_TRAIL_COLOR} }], ${BASEHALF_AGENT_HEATS} }`);
		assert.deepStrictEqual({
			held: BASEHALF_AGENT_SKILL_RUNNING_MARKDOWN.includes(section),
			boardErrors: board.errors,
			models: board.board?.parts.map(part => part.model?.is),
			bodies: [...board.board?.bodies?.keys() ?? []],
			worldErrors: world.errors,
			trails: world.world?.trails?.map(trail => [trail.object, trail.point, trail.while]),
			shownErrors: shown.errors,
			heats: shown.world?.heats?.map(heat => [heat.object, heat.body.object, heat.body.body]),
			trailColor: shown.world?.trails?.[0].color,
			// Bodies, heaters, thermistors, fans, what follows, what is found, the report's heat, trails, and the run's limit.
			untold: [
				'"capacity"', '"loss"', '`most`', '`start`', 'start a bed warm', 'None has a figure of its own', 'T∞ + (T0 − T∞)', 'reaches 200 °C in 69 s',
				'"is": "heater"', '3.6 ohms', 'give the MOSFET its own `amps`', '`over rating`', '"is": "thermistor"', '"beta": 3950', '"table"', '4.7 kΩ', '978 of 1024', 'Without `body` it reads the air',
				'`cools`', 'in proportion to its speed', '`heat`', '`samples`', '`joules`', '`too hot`', 'is your firmware\'s',
				'"trails"', '"while": "e"', '"while": "pen <= 0"', 'so does a move back (a retraction)', '`layers`', '`path`', '`within`',
				'"heats": [{ "object": "hotend", "body": "pcb.hotend" }]', 'toward an orange red as the body heats', 'all of it at the body\'s `most`', '"color": "#ff8c1a"', 'the filament\'s or the ink\'s',
				'600 at most', 'heat between two bodies', 'what a trail lays'
			].filter(word => !section.includes(word))
		}, {
			held: true,
			boardErrors: undefined,
			models: ['heater', 'thermistor', 'motor'],
			bodies: ['hotend', 'bed'],
			worldErrors: undefined,
			trails: [['nozzle', [0, 0, -30], { is: 'joint', joint: 'e' }]],
			shownErrors: undefined,
			heats: [['hotend', 'pcb', 'hotend']],
			trailColor: '#ff8c1a',
			untold: []
		});
	});

	test('tells agents that a part runs while it has power, how a key powers a machine, a button closed at rest, a diode, the input ratings, a motor\'s winding, a steady current, a slip, and another firmware, with fragments the readers read (board running and world running, D187)', () => {
		const boards = BASEHALF_AGENT_BOARDS_SECTION.join('\n');
		const board = BASEHALF_AGENT_RUNNING_BOARD_SECTION.join('\n');
		const world = BASEHALF_AGENT_RUNNING_WORLD_SECTION.join('\n');
		// A key's contact closed at rest on a regulator's enable, and a diode, as the section writes them, on a board of the tests' footprints.
		const keyed = readBaseHalfBoard(`{ "board": 1, "outline": { "rect": [30, 20] }, "parts": [
			{ "name": "J8", "footprint": "0603", "at": [0, 0], "model": { "is": "button", "normally": "closed" } },
			{ "name": "D2", "footprint": "0603", "at": [0, 5], "pins": { "K": 1, "A": 2 }, "model": { "is": "diode", "volts": 0.93, "amps": 1, "reverseVolts": 50 } },
			{ "name": "U2", "footprint": "sot223", "at": [8, 0], "pins": { "GND": 1, "VOUT": 2, "VIN": 3, "EN": 4 }, "model": { "is": "regulator", "volts": 5, "enable": "EN", "inputVolts": 32 } }] }`, testFootprints);
		const latching = readBaseHalfWorld('{ "world": 1, "objects": [{ "name": "pcb", "board": "conveyor.board.json" }, { "name": "keySwitch", "steps": [{ "name": "barrel", "do": "box", "from": [0, 0, 0], "to": [10, 10, 4] }] }], "controls": [{ "object": "keySwitch", "part": "pcb.J8", "latch": true }] }');
		assert.deepStrictEqual({
			keyedErrors: keyed.errors,
			models: keyed.board?.parts.map(part => part.model),
			latchingErrors: latching.errors,
			latch: latching.world?.controls?.map(control => control.latch),
			untoldOfBoards: ['begins with a letter or a digit', 'not `+5V`'].filter(word => !boards.includes(word)),
			untoldOfBoardRuns: [
				// Power over time, and a key that powers the whole board (board running, "Power over time").
				'whether or not its chip has power at the start', '1.8 V or more', 'It starts from its reset when its power comes', 'with its memory 0', 'EEPROM keeps what was written', 'its pins let go of their nets',
				'`powered`', '[[0.1, 5], [5.5, 7]]', 'nothing on the board could ever give it power', 'at the end of the run where its power never came', 'start as at the start of a run when it comes',
				'A key or a power switch that turns the whole board on and off', 'in the supply\'s line', 'holds a regulator\'s `enable` to the ground while the key is off', '"press": [{ "part": "J8", "at": 0.1, "for": 5 }]', 'a control that latches', 'a TPS709\'s EN takes 7 V at most',
				// A button closed at rest, a diode, the input of a regulator, what is watched, and a divider's level.
				'`"normally": "closed"`', '| `diode` | `A`, `K` | `volts`, `amps`, `reverseVolts`, `surge`, `surgeSeconds` |', '0.93 V at 1 A unless given', 'carries nothing back', 'a flyback diode', 'keeps a battery put in backwards from the board',
				'`inputVolts` (the absolute maximum of its input)', 'as a TPS70950\'s 32', 'its `inputVolts`, or its `junction` from the time its junction passes it, a diode above its `amps` or its `reverseVolts`', 'its junction follows its heat over time through its package',
				'`changes`, how many there were', 'the first 199 changes', 'with `kept` where it holds fewer', 'high at 0.6 of the way or more', 'held low by 100 kilohms is high', 'or a motor driver told to drive has none',
				// What running a board says of D195: `set` with an expression, the reference pin, DIDR0, the enable, and where the way stops.
				'an expression of numbers in quotes', 'its `AREF` pin', 'DIDR0', 'never `unknown`', 'not one on its own input\'s net', 'where the way from the supply stops', 'a diode in backwards'
			].filter(word => !board.includes(word)),
			untoldOfWorldRuns: [
				'`henries`, its winding\'s inductance', '0.47 ms through a bridge', 'by the wave\'s mean', 'mean what they say', 'some 168 of its 200 rpm',
				'`"inputVolts": 11.8`', '"inputVolts": 50', 'is `no power` at its `VM` the first time its inputs tell it to drive', 'slips under it by its friction',
				'{ "object": "keySwitch", "part": "pcb.J8", "latch": true }', 'letting go does nothing', '`held`', 'The board runs from the start without power', 'coasts its motor',
				'"firmware": { "pcb": "build/probe.hex" }', 'needs no copy of its board file', '`steady`', 'within 1%', 'the current with the belt at full speed'
			].filter(word => !world.includes(word))
		}, {
			keyedErrors: undefined,
			models: [{ is: 'button', normally: 'closed' }, { is: 'diode', volts: 0.93, amps: 1, reverseVolts: 50 }, { is: 'regulator', volts: 5, enable: 'EN', inputVolts: 32 }],
			latchingErrors: undefined,
			latch: [true],
			untoldOfBoards: [],
			untoldOfBoardRuns: [],
			untoldOfWorldRuns: []
		});
	});

	test('tells agents what a run is expected to do and how its report and its exit code say whether it held, with an example the reader of the request reads (world running, D249)', () => {
		const world = BASEHALF_AGENT_RUNNING_WORLD_SECTION.join('\n');
		const read = readBaseHalfWorldExpectations((JSON.parse(`{ ${BASEHALF_AGENT_EXPECT} }`) as { expect: unknown }).expect, 5);
		assert.deepStrictEqual({
			problem: read.problem,
			quantities: read.expectations?.map(each => each.quantity),
			untold: [
				'**What the machine is for.**', BASEHALF_AGENT_EXPECT, 'never into the world or the board file, which say what exists',
				'a `joint`\'s value', '`"turned"`, the degrees it turned from the start', 'whether two objects `touch`, `"is": "touching"` or `"apart"`', 'its mean over each millisecond as a size', '`"is": "high"`', 'a switch `"is": "closed"`', '`"is": "present"` or `"absent"`', '`"where": "pcb.J2"`',
				'`within` as `[least, most]`', '`at` a moment', 'throughout, the whole run unless given', '`by` a moment, once', 'Times are whole milliseconds',
				'`expected` in the report, right after `ran`', '`held`, `failed`, or `undecided`', '`when` and `value`', 'the moment it came nearest its bound',
				'The command exits with 2 when an expectation failed', '`ok` says only that nothing was found', 'by its place (`expect[2]`)',
				'with 2 when an expectation failed in a run that kept to physics to its end'
			].filter(word => !world.includes(word))
		}, { problem: undefined, quantities: ['joint', 'object', 'touch', 'current', 'sense', 'finding'], untold: [] });
	});

	test('tells agents of a trail made on an object, several trails of one object, a feed of any speed, layers that keep their length, lines sent a line at a time, a MOSFET\'s notes, and an export that makes its folder, with fragments the readers read (world running and board running, D190)', () => {
		const world = BASEHALF_AGENT_RUNNING_WORLD_SECTION.join('\n');
		const board = BASEHALF_AGENT_RUNNING_BOARD_SECTION.join('\n');
		const worlds = BASEHALF_AGENT_WORLDS_SECTION.join('\n');
		const printer = readBaseHalfWorld(`{ "world": 1, "parameters": { "e": 0, "y": 0 }, "objects": [{ "name": "nozzle", "steps": [{ "name": "tip", "do": "box", "from": [0, 0, 0], "to": [1, 1, 1] }] },
			{ "name": "bed", "at": [0, "y", 0], "steps": [{ "name": "plate", "do": "box", "from": [0, 0, -3], "to": [200, 200, 0] }] }], ${BASEHALF_AGENT_TRAIL_ON} }`);
		const sent = readBaseHalfBoardSerialEntry((JSON.parse(`{ ${BASEHALF_AGENT_SERIAL_FILE} }`) as { serial: unknown[] }).serial[0], true);
		assert.deepStrictEqual({
			printerErrors: printer.errors,
			trails: printer.world?.trails?.map(trail => [trail.name, trail.object, trail.on?.object]),
			sent: sent.entry,
			untoldOfWorldRuns: [
				// A trail made on an object, several of one object, a feed of any speed, where a stretch begins and ends, and a layer's length.
				'`on` another object', 'the part it prints is the nozzle\'s way on the bed', '"on": "bed"', 'An object may make several trails', 'give a `name` to all but one', 'however slow the feed is',
				'no longer than twice the way between the two before or the two after', 'a travel of the point while the feed stands', 'part of a step\'s way inside it', 'a layer keeps all of its length', 'with its `object` where it has a name of its own and `on` where it is made on an object',
				// Lines sent a line at a time, in the view and in the command, a MOSFET's notes, and the finding of an answer that did not come.
				'Send File…', 'each after the board answers with a line that begins with `ok`', 'a trail made on an object moves with it', '"pin": "U1.PJ0"', '"file": "job.gcode", "after": "ok", "wait": 300', '"lines": ["G28", "G1 Z5"]',
				'a buffer of 64 bytes', 'a gate whose pin the firmware never made an output', 'A pin your firmware drives low the whole run says nothing', '`no answer`', '`streamed`'
			].filter(word => !world.includes(word)),
			untoldOfBoardRuns: [
				'Send a job as a host does', '"file": "job.gcode", "after": "ok", "wait": 300', '`text` with `after`', 'A line of nothing but spaces is not sent', 'the lines after it are not sent and the run finds `no answer`',
				'as a heat-up of minutes does', 'the 64 bytes of the Arduino core\'s `Serial`', '`streamed`', '`unsent`', '`answered`', '`ranOut`', '`waiting`', 'Without `after`, `lines` and `file` are sent at once as one text', '`no answer` (a line sent a line at a time'
			].filter(word => !board.includes(word)),
			untoldOfWorlds: ['they make the folder of `out` where it is not there', 'has `"ok": false` and `"written": null`'].filter(word => !worlds.includes(word))
		}, {
			printerErrors: undefined,
			trails: [['print', 'nozzle', 'bed'], [undefined, 'nozzle', undefined]],
			sent: { at: 0.05, board: 'pcb', after: 'ok', wait: 300, is: 'file', file: 'job.gcode' },
			untoldOfWorldRuns: [],
			untoldOfBoardRuns: [],
			untoldOfWorlds: []
		});
	});

	test('tells agents that every edge of a wave is run, how long a run of a motor\'s wave and of a printer takes, and that the view keeps up with such a wave (board running and world running, D192)', () => {
		const board = BASEHALF_AGENT_RUNNING_BOARD_SECTION.join('\n');
		const world = BASEHALF_AGENT_RUNNING_WORLD_SECTION.join('\n');
		assert.deepStrictEqual({
			untoldOfBoardRuns: [
				'every edge of a wave is run', 'no wave is averaged', 'how long a run takes is what its chip does', 'ramps a motor by a wave of 20 kHz runs its 3 s in some 2 s',
				'some four times as fast as real time', '600 s of it take two or three minutes', 'Ask for the `for` the question needs'
			].filter(word => !board.includes(word)),
			untoldOfWorldRuns: [
				'A motor that a wave of 20 kHz ramps keeps up with real time there', 'runs behind real time, every edge of it', 'the view says how far beside its time'
			].filter(word => !world.includes(word))
		}, {
			untoldOfBoardRuns: [],
			untoldOfWorldRuns: []
		});
	});

	test('links Claude Code\'s folder and the shared one to BaseHalf\'s own copy, and is offered until one of them is linked', () => {
		const copy = URI.file('/home/user/.basehalf/agent-skill/basehalf');
		assert.deepStrictEqual({
			targets: BASEHALF_AGENT_SKILL_TARGETS.map(target => [target.label, target.segments.join('/')]),
			copy: BASEHALF_AGENT_SKILL_COPY_SEGMENTS.join('/'),
			states: [
				baseHalfAgentSkillState({ kind: 'missing' }, copy),
				baseHalfAgentSkillState({ kind: 'link', target: copy }, copy),
				baseHalfAgentSkillState({ kind: 'link', target: URI.file('/home/user/my-skills/basehalf') }, copy),
				baseHalfAgentSkillState({ kind: 'folder' }, copy),
				baseHalfAgentSkillState({ kind: 'file' }, copy)
			],
			offers: [
				baseHalfAgentSkillOffer(['missing', 'missing']),
				baseHalfAgentSkillOffer(['copy', 'missing']),
				baseHalfAgentSkillOffer(['copy', 'copy']),
				baseHalfAgentSkillOffer(['other', 'copy']),
				// A link the user removed for one agent stays removed.
				baseHalfAgentSkillOffer(['linked', 'missing']),
				baseHalfAgentSkillOffer(['linked', 'linked'])
			]
		}, {
			targets: [['Claude Code', '.claude/skills/basehalf'], ['Codex', '.agents/skills/basehalf']],
			copy: '.basehalf/agent-skill/basehalf',
			states: ['missing', 'linked', 'other', 'copy', 'other'],
			offers: ['install', 'install', 'update', 'update', undefined, undefined]
		});
	});

	test('keeps BaseHalf\'s own copy at the bundled skill: each file that differs, `SKILL.md` last, a file of an earlier text removed, and nothing over a higher version (agent skill, "Keeping it current")', () => {
		const withVersion = (version: string) => BASEHALF_AGENT_SKILL_MARKDOWN.replace(`version: "${BASEHALF_AGENT_SKILL_VERSION}"`, `version: "${version}"`);
		const ours = Number(BASEHALF_AGENT_SKILL_VERSION);
		const bundled: Record<string, string> = Object.fromEntries(BASEHALF_AGENT_SKILL_FILES.map(file => [file.name, file.text]));
		const withoutWorlds = Object.fromEntries(Object.entries(bundled).filter(([name]) => name !== 'worlds.md'));
		const changes = (copy: Record<string, string>) => {
			const { write, remove } = baseHalfAgentSkillCopyChanges(new Map(Object.entries(copy)));
			return { write: write.map(file => file.name), remove };
		};
		const nothing = { write: [], remove: [] };
		assert.deepStrictEqual({
			version: baseHalfAgentSkillVersion(BASEHALF_AGENT_SKILL_MARKDOWN),
			lower: baseHalfAgentSkillVersion(withVersion(String(ours - 1))),
			none: baseHalfAgentSkillVersion('# no front matter\n'),
			changes: {
				missing: changes({}),
				same: changes(bundled),
				unreadable: changes({ ...bundled, 'SKILL.md': '' }),
				// The single file of an earlier text, which names no file beside it.
				lower: changes({ 'SKILL.md': withVersion(String(ours - 1)) }),
				sameOtherBytes: changes({ ...bundled, 'SKILL.md': `${BASEHALF_AGENT_SKILL_MARKDOWN}edited\n` }),
				// A file added: one beside `SKILL.md` that the copy does not have yet, or that was changed.
				besideMissing: changes(withoutWorlds),
				besideEdited: changes({ ...bundled, 'boards.md': 'edited' }),
				// A file taken away: one of an earlier text that this one no longer has.
				earlierFile: changes({ ...bundled, 'heat.md': 'of an earlier text' }),
				// The system's file and another BaseHalf's write that has not ended are left.
				left: changes({ ...bundled, '.DS_Store': '', 'SKILL.md.basehalf-tmp-1f2e': 'half' }),
				// A newer BaseHalf's copy keeps every file it has, also one this text does not know.
				higher: changes({ 'SKILL.md': withVersion(String(ours + 1)), 'boards.md': 'newer', 'heat.md': 'newer' })
			},
			// Only BaseHalf's own text, of any version, is BaseHalf's to replace.
			isBaseHalfs: {
				bundled: baseHalfIsAgentSkillText(BASEHALF_AGENT_SKILL_MARKDOWN),
				earlier: baseHalfIsAgentSkillText(withVersion('3')),
				anotherSkill: baseHalfIsAgentSkillText('---\nname: basehalf-notes\nmetadata:\n  version: "1"\n---\n\nMine.\n'),
				noVersion: baseHalfIsAgentSkillText('---\nname: basehalf\n---\n\nMine.\n'),
				noFrontMatter: baseHalfIsAgentSkillText('name: basehalf\n')
			}
		}, {
			version: ours,
			lower: ours - 1,
			none: undefined,
			changes: {
				missing: { write: ['worlds.md', 'boards.md', 'running.md', 'SKILL.md'], remove: [] },
				same: nothing,
				unreadable: { write: ['SKILL.md'], remove: [] },
				lower: { write: ['worlds.md', 'boards.md', 'running.md', 'SKILL.md'], remove: [] },
				sameOtherBytes: { write: ['SKILL.md'], remove: [] },
				besideMissing: { write: ['worlds.md'], remove: [] },
				besideEdited: { write: ['boards.md'], remove: [] },
				earlierFile: { write: [], remove: ['heat.md'] },
				left: nothing,
				higher: nothing
			},
			isBaseHalfs: { bundled: true, earlier: true, anotherSkill: false, noVersion: false, noFrontMatter: false }
		});
	});

	test('takes a folder in an agent\'s folder for BaseHalf\'s skill when it holds nothing but its `SKILL.md` and the files that `SKILL.md` names, of any version (agent skill, "Installing and removing")', () => {
		const file = (name: string) => ({ name, isFile: true });
		const published = BASEHALF_AGENT_SKILL_FILES.map(entry => file(entry.name));
		const earlier = BASEHALF_AGENT_SKILL_MARKDOWN.replace(`version: "${BASEHALF_AGENT_SKILL_VERSION}"`, 'version: "8"');
		const ownSkill = '---\nname: basehalf-notes\nmetadata:\n  version: "1"\n---\n\n[notes.md](notes.md)\n';
		assert.deepStrictEqual({
			// As an installer of skills copies the published folder.
			published: baseHalfIsAgentSkillFolder(BASEHALF_AGENT_SKILL_MARKDOWN, published),
			// As an earlier release wrote it, whose `SKILL.md` names the files of its own text.
			onlySkill: baseHalfIsAgentSkillFolder(earlier, [file('SKILL.md')]),
			someOfItsFiles: baseHalfIsAgentSkillFolder(earlier, [file('SKILL.md'), file('boards.md')]),
			withAFileOfTheUser: baseHalfIsAgentSkillFolder(BASEHALF_AGENT_SKILL_MARKDOWN, [...published, file('notes.txt')]),
			withAFolder: baseHalfIsAgentSkillFolder(BASEHALF_AGENT_SKILL_MARKDOWN, [...published, { name: 'worlds', isFile: false }]),
			// A file this text does not name, which a copy of a later text names, is the later copy's.
			ofALaterText: baseHalfIsAgentSkillFolder(`${BASEHALF_AGENT_SKILL_MARKDOWN}\n[heat.md](heat.md)\n`, [...published, file('heat.md')]),
			namedByThisTextOnly: baseHalfIsAgentSkillFolder(earlier.replace('[running.md](running.md)', '`running.md`'), published),
			ownSkill: baseHalfIsAgentSkillFolder(ownSkill, [file('SKILL.md'), file('notes.md')])
		}, { published: true, onlySkill: true, someOfItsFiles: true, withAFileOfTheUser: false, withAFolder: false, ofALaterText: true, namedByThisTextOnly: false, ownSkill: false });
	});

	test('tells agents that a capacitor holds its charge: its model and figures, a filter, a reset, a pin\'s Schmitt trigger, and its peak that the ratings of what lasts do not hold, with capacitors the readers read (board running, D204)', () => {
		const board = BASEHALF_AGENT_RUNNING_BOARD_SECTION.join('\n');
		const read = readBaseHalfBoard(`{ "board": 1, "outline": { "rect": [30, 20] }, "parts": [
			{ "name": "C1", "footprint": "0603", "at": [0, 0], "value": "4u7", "model": "capacitor" },
			{ "name": "C2", "footprint": "0603", "at": [0, 5], "value": "10uF", "model": { "is": "capacitor", "ohms": 0.05, "volts": 16, "leakage": 0.000003 } }] }`, testFootprints);
		assert.deepStrictEqual({
			errors: read.errors,
			models: read.board?.parts.map(part => part.model),
			untold: [
				'`"model": "capacitor"`', '`"4u7"`', '`ohms` (its ESR)', '`volts` (its rated voltage', '`leakage` (the amperes it leaks at `volts`)', 'C dv/dt = i exactly',
				'RC ln 10, 23 ms', '`chip.reset`', 'as a Schmitt trigger', 'high from 0.6 of the supply, low up to 0.3', 'takes its bounces', 'A capacitor starts empty', 'Ratings of what a part takes for good are of what lasts'
			].filter(word => !board.includes(word)),
			// What the section no longer says: that a capacitor carries no current.
			told: ['a capacitor among them', 'no capacitor charging', '(a connector, a capacitor, a test point)'].filter(word => board.includes(word))
		}, {
			errors: undefined,
			models: [{ is: 'capacitor' }, { is: 'capacitor', ohms: 0.05, volts: 16, leakage: 0.000003 }],
			untold: [],
			told: []
		});
	});

	test('tells agents that a capacitor and a winding ring together, an inductor, a freewheel along its diodes\' curve, and the ratings of a pulse, with the fields the readers read (board running, D206)', () => {
		const board = BASEHALF_AGENT_RUNNING_BOARD_SECTION.join('\n');
		const read = readBaseHalfBoard(`{ "board": 1, "outline": { "rect": [30, 20] }, "parts": [
			{ "name": "L1", "footprint": "0603", "at": [0, 0], "value": "1mH", "model": { "is": "inductor", "ohms": 1.2, "amps": 0.5 } },
			{ "name": "D1", "footprint": "0603", "at": [0, 5], "pins": { "A": 2, "K": 1 }, "model": { "is": "diode", "surge": 30, "surgeSeconds": 0.0083 } },
			{ "name": "C1", "footprint": "0603", "at": [5, 0], "value": "100uF", "model": { "is": "capacitor", "ripple": 0.5 } }] }`, testFootprints);
		assert.deepStrictEqual({
			errors: read.errors,
			models: read.board?.parts.map(part => part.model),
			untold: [
				'| `inductor` |', '`surge`, `surgeSeconds`', '`ripple` (its ripple current in amperes rms)', '`henries` (or its `value`', 'its DCR', 'carried together, as one linear system', 'ring at 1378 Hz',
				'V D (1 - D) / (8 L C f^2)', 'holds its rail while a motor\'s current rises', 'along their curve, to 0', 'absolute maximum of 40 mA', 'a diode by its pulse\'s heat to its `surge`', 'a flat 25 A for 5.9 ms or 50 A for 1 ms is', 'a MOSFET to its `pulse`',
				'rms over each second to its `ripple`', 'drives 100 uF with no resistor is `over rating`', 'held to none, which its `figures` say', 'in 1.07 ms through a 1N4001'
			].filter(word => !board.includes(word)),
			// What the section no longer says: that a winding's current ends at once, and that no rating holds a peak.
			told: ['since the run ends a motor\'s current at once when its way opens', 'which a rating does not hold'].filter(word => board.includes(word)),
			world: ['`diodeAmps` 1', '`pulse`, its pulsed drain current', 'against `VM` and their curve'].filter(word => !BASEHALF_AGENT_RUNNING_WORLD_SECTION.join('\n').includes(word))
		}, {
			errors: undefined,
			models: [{ is: 'inductor', ohms: 1.2, amps: 0.5 }, { is: 'diode', surge: 30, surgeSeconds: 0.0083 }, { is: 'capacitor', ripple: 0.5 }],
			untold: [],
			told: [],
			world: []
		});
	});

	test('tells agents that a freewheel\'s current is its part\'s, a winding cut off goes somewhere, a supply has a lead, a part follows its input, an output is from its own ground, and power is the solve\'s, with the fields the readers read (board running, D211)', () => {
		const board = BASEHALF_AGENT_RUNNING_BOARD_SECTION.join('\n');
		const read = readBaseHalfBoard(`{ "board": 1, "outline": { "rect": [30, 20] }, "parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [0, 0], "pins": { "V": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V": 5, "GND": 0 }, "ohms": 0.2, "henries": 0.000001, "pulse": 2, "pulseSeconds": 0.001 } },
			{ "name": "Q1", "footprint": { "pads": [{ "pin": 1, "at": [0, 0], "size": [0.6, 1] }, { "pin": 2, "at": [1.9, 0], "size": [0.6, 1] }, { "pin": 3, "at": [0.95, 2.2], "size": [0.6, 1] }] }, "at": [5, 0], "pins": { "G": 1, "S": 2, "D": 3 }, "model": { "is": "mosfet", "diodeVolts": 1.3, "diodeAmps": 25, "drainVolts": 55, "avalanche": 0.21 } }] }`, testFootprints);
		assert.deepStrictEqual({
			errors: read.errors,
			models: read.board?.parts.map(part => part.model?.is),
			untold: [
				'`henries`, `pulse`, `pulseSeconds`', 'peaks at 10.4 A at 4 us', '10 uF on VBUS at its connector', 'has `mean`, the most of its mean current over a second', 'a MOSFET\'s body diode',
				'the MOSFET\'s avalanche at its `drainVolts`', 'held to its `avalanche`', 'through its clamp beyond its supply', 'With nothing, the winding is `over rating`', 'Put a diode across every motor, coil, and relay',
				'never above its input', 'over the chip\'s own `GND`', 'over its own `GND`, fed from its `VCC`', 'by the same circuit that gives the currents', 'a MOSFET that does not conduct',
				'a wave much faster than the winding\'s time constant carries the mean', 'none where you give no `ohms`', 'its own limit of its current is not followed'
			].filter(word => !board.includes(word)),
			world: ['`drainVolts` 30', '`avalanche`, its single pulse avalanche energy EAS', 'Its body diode, from its source to its drain'].filter(word => !BASEHALF_AGENT_RUNNING_WORLD_SECTION.join('\n').includes(word))
		}, {
			errors: undefined,
			models: ['supply', 'mosfet'],
			untold: [],
			world: []
		});
	});

	test('tells agents what the first benchmark\'s agents had to find out, the two ways round, the inch fasteners, and what a picture of a run draws, with fragments the readers read (D214)', () => {
		const worlds = BASEHALF_AGENT_WORLDS_SECTION.join('\n');
		const boards = BASEHALF_AGENT_BOARDS_SECTION.join('\n');
		const running = BASEHALF_AGENT_RUNNING_BOARD_SECTION.join('\n');
		const world = BASEHALF_AGENT_RUNNING_WORLD_SECTION.join('\n');
		const tripod = readBaseHalfWorld(`{ "world": 1, "objects": [
			{ "name": "camera", "steps": [{ "name": "body", "do": "box", "from": [-20, -20, -10], "to": [20, 20, 0] }, { "name": "mount", "do": "hole", "from": [0, 0, 0], "to": [0, 0, -8], "tap": "1/4-20" }] },
			{ "name": "plate", "steps": [{ "name": "slab", "do": "box", "from": [-20, -20, 0], "to": [20, 20, 10] }, { "name": "pass", "do": "hole", "from": [0, 0, 10], "to": [0, 0, 0], "through": true, "clearance": "1/4-20", "counterbore": "socket head" }] },
			{ "name": "screw", "fastener": "1/4-20x1/2 socket head", "at": [0, 0, 3.65] },
			{ "name": "pcb", "board": "main.board.json", "at": [0, 0, 20], "mass": 12 }
		] }`);
		const pads = (count: number) => ({ pads: Array.from({ length: count }, (_, index) => ({ pin: index + 1, at: [index * 2, 0], size: [1, 1] })) });
		const servo = readBaseHalfBoard(JSON.stringify({ board: 1, outline: { rect: [40, 40] }, parts: [{ name: 'S1', footprint: pads(3), at: [0, 0], pins: { SIG: 1, VCC: 2, GND: 3 }, model: { is: 'servo', pulse: [1000, 2000], deadBand: 5 } }] }), testFootprints);
		assert.deepStrictEqual({
			tripod: tripod.errors,
			servo: [servo.errors, servo.board?.parts[0].model],
			worlds: ['a joint of it, a parameter with a `range`, is a size with no range in the file that shares it', 'share that file from the world too', 'and `mass` or `density` as one with steps does', 'among `unweighed`', '`on` (running a world, below) fixes it to another object\'s body only in a run', '`#2-56`, `#4-40`, `#6-32`, `#8-32`, `#10-24`, `#10-32`, `1/4-20`', '`"counterbore": "socket head"`', '`"1/4-20x1/2 flat head"`', '`"1/4-20 hex nut"`', '`"1/4-20 washer"`'].filter(word => !worlds.includes(word)),
			boards: ['a part for each other thing at the same `at` and `rotate`, with `"place": false`', '`qfn`, `mlp`, and `quad`', '`qfn24_w4mm` 4 by 4 mm', 'a round hole, which has copper around it', 'one of the board\'s `holes` at the part\'s place', '`"VBUS": [6, 15]`, `"CC1": 8`, `"CC2": 14`, `"GND": [5, 16]`', 'A net has one width', 'carry its current in copper poured for it'].filter(word => !boards.includes(word)),
			running: ['each register and each quantity its own', '`bias` (in its unit, a number, or one for each axis as `noise` is, never a list)'].filter(word => !running.includes(word)),
			world: ['`deadBand` 10', 'A servo\'s dead band is a band of its error', 'whatever the switch\'s `"normally"`', 'so one closed at rest (`"normally": "closed"`) opens while it is pressed', 'a whole number of milliseconds', 'A picture of a run draws the panel on its face with its pixels at that moment', 'A picture of a run draws each trail as far as it was made then', 'A world\'s run takes no `watch`', 'or of a file it shares, another number'].filter(word => !world.includes(word))
		}, {
			tripod: undefined,
			servo: [undefined, { is: 'servo', pulse: [1000, 2000], deadBand: 5 }],
			worlds: [],
			boards: [],
			running: [],
			world: []
		});
	});
});
