/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { Event } from '../../../../base/common/event.js';
import { isEqual } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { BaseHalfFileLinkEntry } from '../../../../platform/basehalfFiles/common/basehalfFileLinks.js';
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';
import { BASEHALF_NOTE_PALETTE, BASEHALF_NOTE_PALETTE_COLORS } from '../../markdown/common/basehalfNotePalette.js';
import { BASEHALF_AGENT_BOARDS_SECTION, BASEHALF_AGENT_RUNNING_BOARD_SECTION } from './basehalfAgentBoardsSection.js';
import { BASEHALF_AGENT_SHARED_SECTIONS } from './basehalfAgentLaunchInstructions.js';
import { BASEHALF_AGENT_RUNNING_WORLD_SECTION } from './basehalfAgentRunningWorldSection.js';
import { BASEHALF_AGENT_WORLDS_SECTION } from './basehalfAgentWorldsSection.js';

/** The name of the agent skill, and of its folder. */
export const BASEHALF_AGENT_SKILL_NAME = 'basehalf';
/** The entry of the skill, which an agent reads whole whenever it uses the skill. */
export const BASEHALF_AGENT_SKILL_FILE_NAME = 'SKILL.md';
/** The files beside `SKILL.md`, which hold the hardware (agent skill, "The files of the hardware"). */
export const BASEHALF_AGENT_SKILL_WORLDS_FILE_NAME = 'worlds.md';
export const BASEHALF_AGENT_SKILL_BOARDS_FILE_NAME = 'boards.md';
export const BASEHALF_AGENT_SKILL_RUNNING_FILE_NAME = 'running.md';
/** A whole number that grows whenever the text of a file of the skill changes. BaseHalf's own
 * copy never takes the text of a lower version (agent skill, "Keeping it
 * current"). Development builds wrote texts numbered 14 and 15 into that copy, and
 * release 0.7.1 wrote 16, which had not the comments yet, so 17 holds both.
 * Version 19 adds worlds (D161). Version 20 adds boards (D162) and what the
 * engine of worlds learned from agents that used it. Version 21 adds a world
 * that runs (D182). Version 22 puts the hardware in files beside `SKILL.md`
 * (D186). Version 25 says what is recorded while several objects of a world
 * are selected (D215). Version 26 no longer says that a cylinder rolls a
 * little fast on a gentle slope: it rolls by its law (D222). Version 27 says
 * an object's `elastic`, by which a ball or a cylinder resists rolling (D225).
 * Version 28 says that no table of materials is held: where an object's
 * figures come from, and what stands in for one left out (D227). Version 29
 * says that a moving solid touches by its solid, and which does not (D228).
 * Version 30 says a stepper's torque comes from its coils' current, what a
 * run's `expect` decides, and the fields of batteries, supply limits, fuses,
 * heat over time, the ADC's input, nets' voltages, and threads (D238-D253).
 * The repository publishes this text too, and the plugin's version there is
 * this number (agent skill, "The published copy"): after a change, run
 * `npm run basehalf:publish-agent-skill`. */
export const BASEHALF_AGENT_SKILL_VERSION = '30';

/**
 * The version of the Claude Code plugin that the repository publishes the
 * skill in (agent skill, "The published copy"): the version of the text, so
 * that an agent takes a new copy of the plugin exactly when the text changed.
 */
export const BASEHALF_AGENT_SKILL_PLUGIN_VERSION = `${BASEHALF_AGENT_SKILL_VERSION}.0.0`;

/** Where BaseHalf is, for the agent of a person who has the skill and not BaseHalf. */
export const BASEHALF_AGENT_SKILL_HOME_PAGE = 'https://basehalf.com';
export const BASEHALF_AGENT_SKILL_REPOSITORY = 'https://github.com/Pointa-Labs/basehalf';

/**
 * What the skill is where BaseHalf is not installed (agent skill, "The
 * skill", item 1; "The published copy"). A person can install the skill from
 * the repository without BaseHalf. These are statements: the text does not
 * tell an agent to recommend BaseHalf, and never to make `.bh/`.
 */
export const BASEHALF_AGENT_SKILL_WITHOUT_BASEHALF = `Only BaseHalf makes \`.bh/\`, when it shows a folder as a canvas. Having this skill makes no folder a workspace. BaseHalf is a free and open-source desktop app, at ${BASEHALF_AGENT_SKILL_HOME_PAGE}; its source is at ${BASEHALF_AGENT_SKILL_REPOSITORY}.`;

/**
 * What an agent decides by. It leads with the one sign of a BaseHalf
 * workspace, a hidden `.bh/` directory, and says to look for it, because an
 * agent does not see hidden entries unless it lists them. It asks only about
 * the working folder: every session on the machine reads this text, and a
 * look above the working folder is one the agent has to ask the user for.
 */
export const BASEHALF_AGENT_SKILL_DESCRIPTION = 'A folder that contains a hidden `.bh/` directory is a BaseHalf workspace. Before you read, write, move, or rename notes and files, check whether your working folder has `.bh/` (list hidden entries to see it), and use this skill if it does. Also use it when a Markdown note has an `upstream` list in its frontmatter, when asked what a file is for, what it builds on (upstream), or what uses it (downstream), and to make or change a 3D part, a circuit board, or a machine whose firmware moves its parts, which are files whose names end in `.world.json` and `.board.json`. In such a workspace, also use it when a request does not say which file or text it is about, such as "this", "here", or "improve it": BaseHalf can record what the user selected.';

/**
 * What the record of the user's selection is (the selection agents can see,
 * "The skill"). It says what the record means, not when to read it, and it is
 * true with the record missing: a user can stop sharing the selection and
 * keep the skill.
 */
export const BASEHALF_AGENT_SELECTION_SECTION: readonly string[] = [
	'## What the user selected',
	'',
	'BaseHalf records what the user selected last in this workspace, in `.bh/cache/selection.yaml`. When the user\'s request does not say which file, card, or text it is about, such as "this", "here", or "improve it", it is about what they selected. When the request names something else, the request wins.',
	'',
	'The file exists only while BaseHalf is open with this workspace and the user shares the selection, which a setting of BaseHalf turns off. When there is no file, you cannot know what the user selected: ask what they mean. The file changes whenever the user selects something else, also while you work. Read it again before you rely on it later. Never write it. Its fields:',
	'',
	'- `selected` says what the user selected:',
	'  - `folder`: nothing, on the canvas of the folder at `path`;',
	'  - `card`: the file or folder at `path`. It is the selected card, the note the user is editing with no text selected, or the card open in Card Detail;',
	'  - `cards`: two or more cards, listed under `paths`;',
	'  - `text`: text in the note at `path`, on lines `first_line` to `last_line` of the file, counted from 1 with the frontmatter. `text` is the selected text as the note shows it, without Markdown marks. `text_is_cut: true` means the selection was longer and the text is cut; the lines are complete.',
	'  - `text` in a PDF or a book: `path` is the PDF or the book. A PDF\'s text is on pages `first_page` to `last_page`, counted from 1. A book\'s text begins in the chapter of its contents named by `chapter`, which is missing when the book names none there. `text` is the text as BaseHalf\'s reader shows it.',
	'  - `committed: true` on `text`: the user selected it in the earlier version of the file, while comparing the two. `first_line` and `last_line` are lines of that version in git, not of the file now.',
	'  - `comment`: the comment whose note, or the highlight whose tools, the user has open in the PDF, the book, or the note at `path`. `comment` is its id in that file\'s comments, `quote` its passage (missing for a comment on a place of a page), and `text` its words (empty for a highlight).',
	'- Paths are relative to the workspace folder and use forward slashes. The workspace folder itself is `.`.'
];

/**
 * Where an image or a sound that an agent made with a tool of its own goes
 * (agent skill, "The skill", section 5): the folder of the canvas the user
 * works on, which the record of the selection names. It names no tool, and it
 * is not in the launch instruction.
 */
export const BASEHALF_AGENT_OWN_IMAGE_SECTION: readonly string[] = [
	'## An image or a sound you make yourself',
	'',
	'When you make an image or a sound with a tool of your own, such as your own image generation, put the file in the folder of the canvas the user works on, where it is a card. That folder is the one `.bh/cache/selection.yaml` names: the folder at `path` when `selected` is `folder`, and otherwise the folder that holds the selected card, cards, or note. When there is no record, ask the user which folder.'
];

/**
 * Where a note's files are (agent skill, "The skill", item 7; files in
 * notes, rule 47): in the note's own folder in the store, linked relative to
 * the note. It says how to put a file in and take one out, never by moving
 * anything under `.bh/`. It is not in the launch instruction.
 */
export const BASEHALF_AGENT_NOTE_FILES_SECTION: readonly string[] = [
	'## Files inside a note',
	'',
	'A picture, a video, a sound, or any other file put into a note is content. It is in `.bh/attachments/<folder>/`, one folder per note, and the note links it relative to itself, as `![photo.png](../.bh/attachments/7k3f9q2m1x/photo.png)` from a note one folder down.',
	'',
	'- To put a file into a note when the user asks, an image or a sound you make for the note too, copy it into the folder that the note\'s other links into `.bh/attachments/` use. When there is none, make a new folder of 10 random lowercase letters and digits in the `.bh/attachments/` of the nearest folder at or above the note that has `.bh/` or `.git`. Never overwrite a file there: give a taken name a number, as `photo 2.png`.',
	'- Link it relative to the note, with every space and every ASCII punctuation mark other than `-`, `.`, `_`, `~`, and `/` written as `%XX`: `my%20photo%20%281%29.png`.',
	'- To take a file out of a note, remove its link. Never move, rename, or delete anything under `.bh/`.',
	'- When you move a note into a folder of another depth, give its links into `.bh/attachments/` the `../` its new place needs.',
	'- A selected file under `.bh/attachments/` belongs to the note whose links name its folder.'
];

/**
 * The formats a note keeps (agent skill, "The skill", item 6; note formats,
 * rule 86): the spellings in which a note holds what Markdown has no syntax
 * for, each as BaseHalf's writer writes it, which its editor edits.
 */
export const BASEHALF_AGENT_NOTE_FORMATS_SECTION: readonly string[] = [
	'## The formats a note keeps',
	'',
	'A note is Markdown. Where Markdown has no syntax for a format, the note holds a small HTML tag. BaseHalf\'s editor edits a block when its tags are spelled exactly as below, and keeps any other spelling as written: shown, but not edited there. Write these spellings, and keep them as they are when you edit around them.',
	'',
	'- Underline: `<u>underlined words</u>`.',
	'- A color of the text, of the background behind it, or of both, `color:` first: `<span style="color:#e8706b;">red words</span>`, `<span style="background-color:#4a401d;">words on yellow</span>`, `<span style="color:#e8706b;background-color:#4a401d;">both</span>`. The nine colors, each as text and as background: ' + BASEHALF_NOTE_PALETTE_COLORS.map(color => `${color} \`${BASEHALF_NOTE_PALETTE[color].text}\` and \`${BASEHALF_NOTE_PALETTE[color].background}\``).join(', ') + '.',
	'- The width of a picture: `<img alt="Diagram" src="diagram.png" width="320">`.',
	'- A caption: `<figure><img alt="Photo" src="photo.png"><figcaption>A caption</figcaption></figure>`.',
	'- A video and a sound: `<video src="clip.mp4" controls></video>` and `<audio src="talk.mp3" controls></audio>`.',
	'- A link to a file whose name has a space: `[my file](my%20file.md)`.',
	'',
	'A toggle, a blank line after its summary and before its end; `<details open>` for one that shows open:',
	'',
	'```',
	'<details>',
	'<summary>Title</summary>',
	'',
	'The blocks it holds.',
	'',
	'</details>',
	'```'
];

/**
 * Where the comments of a PDF, a book, or a note are, and how an agent reads
 * and writes them (agent skill, "The skill", item 8; comments, "Agents"). It
 * is not in the launch instruction.
 */
export const BASEHALF_AGENT_COMMENTS_SECTION: readonly string[] = [
	'## Comments',
	'',
	'A PDF, a book, or a note can have comments, in `.bh/mirror/<path>/comments.yaml`, where `<path>` is the file\'s path relative to the workspace folder. An entry with `text` is a comment: words about a passage, shown under a yellow wavy line. An entry without `text` and `replies` is a highlight of a PDF or a book: a passage in a `color`. A passage can have both, as two entries. The file is never changed by them. BaseHalf shows a change of `comments.yaml` at once. Keep it YAML:',
	'',
	'```yaml',
	'comments:',
	'  - id: "h3n6s0dx"',
	'    page: 3',
	'    quote: "the passage, as the reader shows it"',
	'    color: "blue"',
	'  - id: "m4k2p9wq"',
	'    page: 3',
	'    quote: "the passage, as the reader shows it"',
	'    text: "the user\'s words"',
	'    replies:',
	'      - text: "your answer"',
	'        by: "Claude Code"',
	'        at: "2026-11-16T09:24:40Z"',
	'```',
	'',
	'- `quote` is the passage, copied exactly from the text as BaseHalf\'s reader shows it: a PDF\'s text, a book\'s text, or a note\'s text without its Markdown marks. Runs of white space count as one space. Quote enough words that the passage is found once.',
	'- `page`, in a PDF: the page the passage begins on, counted from 1 in the file, not the number printed on the page. `chapter`, in a book: the entry of its contents that the passage begins in, when you know it.',
	'- `before` and `after`, which you may leave out: a few words just before and after the passage, which tell apart a quote that the text holds more than once.',
	'- `place: [x, y]` in place of `quote`: a comment on a place of a PDF\'s page, as fractions of the page\'s width and height from its top left corner. A comment with `page` and neither `quote` nor `place` stands at the top right of its page.',
	'- `color`, on a highlight: `yellow` when it is missing, `green`, `blue`, `pink`, or `purple`. A comment has no color.',
	'- `by`: who wrote a comment or a reply when it is not the user. Set it to your own name on everything you write. `at`: when, in ISO 8601 and UTC.',
	'- To add a comment, append it to `comments`. To answer one, append to its `replies`; to answer about a highlight, add a comment with its `quote`. Leave `id` out, or make one of eight lowercase letters and digits that the file does not hold. Change or delete the user\'s highlights, comments, and replies only when the user asks.'
];

/** A link to a file of the skill, which a file of the skill names it by (agent skill, "The files of the hardware"). */
function skillFileLink(name: string): string {
	return `[${name}](${name})`;
}

/**
 * What a world, a board, and a world that runs are, and which file beside
 * `SKILL.md` holds each in full (agent skill, "The skill", item 9; D186). It
 * says where things are: an agent reads `SKILL.md` whole for every task, and
 * the hardware only when a task needs it.
 */
export const BASEHALF_AGENT_HARDWARE_SECTION: readonly string[] = [
	'## Worlds, boards, and machines',
	'',
	'A file whose name ends in `.world.json` is a world: a 3D part or product as a list of steps, from which BaseHalf\'s engine builds exact solids. A file whose name ends in `.board.json` is a circuit board: its parts, where they stand, and which pins are connected, from which the engine draws the copper and writes the files a factory takes. A board with a microcontroller can be run with its firmware against its circuit, and a world that holds boards runs them: the motors on its boards move its joints, and its joints close the boards\' switches. The `basehalf` command checks, pictures, exports, and runs them without a window of BaseHalf.',
	'',
	'Each is in full in a file beside this one:',
	'',
	`- ${skillFileLink(BASEHALF_AGENT_SKILL_WORLDS_FILE_NAME)}: the world file, its steps and the names of their faces, holes and fasteners by their standards, joints, the command for a world, and what \`.bh/cache/selection.yaml\` holds for a face of an open world (\`selected: "world"\`).`,
	`- ${skillFileLink(BASEHALF_AGENT_SKILL_BOARDS_FILE_NAME)}: the board file, its parts, footprints, nets, rules, and pours, the command for a board with its files for a factory and for KiCad, and what \`.bh/cache/selection.yaml\` holds for a part or a net of an open board (\`selected: "board"\`).`,
	`- ${skillFileLink(BASEHALF_AGENT_SKILL_RUNNING_FILE_NAME)}: a board that is run, with the models of its parts, its microcontrollers and their firmware, the report of a run, its currents, its buses, and logic of your own; and a world that runs its boards, with its joints, the actuators that move them, drives, senses, and controls.`
];

/**
 * The text of the skill's `SKILL.md` (agent skill, "The skill"). It is part
 * of the application bundle. It says where a card's badge is and what it
 * means, and never what to read or in what order.
 */
export const BASEHALF_AGENT_SKILL_MARKDOWN = [
	'---',
	`name: ${BASEHALF_AGENT_SKILL_NAME}`,
	// A JSON string is a YAML double-quoted scalar: the colon inside stays text.
	`description: ${JSON.stringify(BASEHALF_AGENT_SKILL_DESCRIPTION)}`,
	'metadata:',
	`  version: ${JSON.stringify(BASEHALF_AGENT_SKILL_VERSION)}`,
	'---',
	'',
	'# BaseHalf workspace',
	'',
	'## Is this a BaseHalf workspace?',
	'',
	'A folder is a BaseHalf workspace when it contains a `.bh/` directory. `.bh` is hidden, so list hidden entries to see it. Your working directory is usually the workspace folder. When it has no `.bh/` and a folder above it has one, that folder is the workspace folder. Every path in this skill is relative to the workspace folder.',
	'',
	'If you find `.bh/`, follow this skill for everything you do in that folder, whether or not BaseHalf is running. If there is no `.bh/`, the folder has nothing of BaseHalf\'s to keep intact, and only what this skill says about a note\'s `upstream` list and about worlds and boards applies.',
	'',
	'In a BaseHalf workspace the user arranges files and folders as cards on a canvas and connects them. Ordinary files are the content. BaseHalf keeps what it knows about each card in the files themselves and in `.bh/`.',
	'',
	BASEHALF_AGENT_SKILL_WITHOUT_BASEHALF,
	'',
	'## A card\'s badge',
	'',
	'Every file and folder is a card. A card\'s badge is what the user recorded about it:',
	'',
	'- **Description**: one line on what the item is for, under `description` in `.bh/mirror/<path>/badge.yaml`. `<path>` is the item\'s path relative to the workspace folder. Many cards have none.',
	'- **Upstream**: the items whose content flows into this one. They are the context the user chose for it. Where the list is depends on the kind of item; see Relationships.',
	'- **Downstream**: the items this one flows into. It is stored nowhere. Find it by searching, as Relationships describes.',
	'',
	'The user can change a badge while you work. Read it from disk when you need it, and again before you rely on it later.',
	'',
	...BASEHALF_AGENT_SELECTION_SECTION,
	'',
	...BASEHALF_AGENT_SHARED_SECTIONS,
	'',
	...BASEHALF_AGENT_OWN_IMAGE_SECTION,
	'',
	...BASEHALF_AGENT_NOTE_FILES_SECTION,
	'',
	...BASEHALF_AGENT_NOTE_FORMATS_SECTION,
	'',
	...BASEHALF_AGENT_COMMENTS_SECTION,
	'',
	...BASEHALF_AGENT_HARDWARE_SECTION,
	''
].join('\n');

/**
 * A file beside `SKILL.md`: its title, one line that says what it covers and
 * where the rest of the skill is, and its sections as `SKILL.md` held them
 * until version 21 (agent skill, "The files of the hardware"). It has no
 * front matter: `SKILL.md` is the entry of the skill.
 */
function skillFileBesideTheEntry(title: string, covers: string, sections: readonly (readonly string[])[]): string {
	return [`# ${title}`, '', covers, '', ...sections.flatMap((section, index) => index === 0 ? section : ['', ...section]), ''].join('\n');
}

const SKILL_FILE_PART_OF_THE_SKILL = `This file is part of the BaseHalf skill; ${skillFileLink(BASEHALF_AGENT_SKILL_FILE_NAME)} beside it says what a BaseHalf workspace is`;

/** The text of `worlds.md`: a 3D part or product (agent skill, "The files of the hardware"). */
export const BASEHALF_AGENT_SKILL_WORLDS_MARKDOWN = skillFileBesideTheEntry(
	'Worlds',
	`A 3D part or product in a world file: what the file holds, how BaseHalf's engine builds it, and the command that checks, pictures, and exports it. ${SKILL_FILE_PART_OF_THE_SKILL}, a circuit board is in ${skillFileLink(BASEHALF_AGENT_SKILL_BOARDS_FILE_NAME)}, and a world that runs in ${skillFileLink(BASEHALF_AGENT_SKILL_RUNNING_FILE_NAME)}.`,
	[BASEHALF_AGENT_WORLDS_SECTION]
);

/** The text of `boards.md`: a circuit board laid out, without its run (agent skill, "The files of the hardware"). */
export const BASEHALF_AGENT_SKILL_BOARDS_MARKDOWN = skillFileBesideTheEntry(
	'Boards',
	`A circuit board in a board file: what the file holds, its footprints, nets, rules, and pours, and the command that routes, checks, pictures, and exports it for a factory and for KiCad. ${SKILL_FILE_PART_OF_THE_SKILL}, a board that is run is in ${skillFileLink(BASEHALF_AGENT_SKILL_RUNNING_FILE_NAME)}, and a world that holds a board in ${skillFileLink(BASEHALF_AGENT_SKILL_WORLDS_FILE_NAME)}.`,
	[BASEHALF_AGENT_BOARDS_SECTION]
);

/**
 * The text of `running.md`: a board that is run and a world that runs its
 * boards, together, since the run of a world is made of the runs of its
 * boards (agent skill, "The files of the hardware", D186).
 */
export const BASEHALF_AGENT_SKILL_RUNNING_MARKDOWN = skillFileBesideTheEntry(
	'Running boards and worlds',
	`A board run with its firmware against its circuit, with the models of its parts, its currents, its buses, and logic of your own, and a world that runs the boards it holds, whose motors move its joints. ${SKILL_FILE_PART_OF_THE_SKILL}, the board file is in ${skillFileLink(BASEHALF_AGENT_SKILL_BOARDS_FILE_NAME)}, and the world file in ${skillFileLink(BASEHALF_AGENT_SKILL_WORLDS_FILE_NAME)}.`,
	[BASEHALF_AGENT_RUNNING_BOARD_SECTION, BASEHALF_AGENT_RUNNING_WORLD_SECTION]
);

/** A file of the skill's folder. */
export interface IBaseHalfAgentSkillFile {
	readonly name: string;
	readonly text: string;
}

/**
 * Every file of the skill, `SKILL.md` first (agent skill, "The skill"). Each
 * is part of the application bundle; BaseHalf writes every one into its own
 * copy, and the repository publishes every one.
 */
export const BASEHALF_AGENT_SKILL_FILES: readonly IBaseHalfAgentSkillFile[] = [
	{ name: BASEHALF_AGENT_SKILL_FILE_NAME, text: BASEHALF_AGENT_SKILL_MARKDOWN },
	{ name: BASEHALF_AGENT_SKILL_WORLDS_FILE_NAME, text: BASEHALF_AGENT_SKILL_WORLDS_MARKDOWN },
	{ name: BASEHALF_AGENT_SKILL_BOARDS_FILE_NAME, text: BASEHALF_AGENT_SKILL_BOARDS_MARKDOWN },
	{ name: BASEHALF_AGENT_SKILL_RUNNING_FILE_NAME, text: BASEHALF_AGENT_SKILL_RUNNING_MARKDOWN }
];

/**
 * The files of the skill's folder that a text of the skill names: the targets
 * of its Markdown links that are a file's name alone (agent skill, "The files
 * of the hardware"). A link inside code is text and names nothing, such as
 * the link of a note that "The formats a note keeps" spells out.
 */
export function baseHalfAgentSkillNamedFiles(text: string): readonly string[] {
	const prose = text.replace(/^```[^\n]*\n[\s\S]*?^```[ \t]*$/gm, '').replace(/`[^`\n]*`/g, '');
	const named = new Set<string>();
	for (const link of prose.matchAll(/\]\(([A-Za-z0-9_-][A-Za-z0-9._-]*)\)/g)) {
		named.add(link[1]);
	}
	return [...named];
}

/** Whose skill folder a location is. */
export type BaseHalfAgentSkillAgent = 'claude' | 'shared';

/** One place the skill is installed, under the user's home folder. */
export interface IBaseHalfAgentSkillTarget {
	readonly agent: BaseHalfAgentSkillAgent;
	/** The agent's name in messages. */
	readonly label: string;
	/** The path of the skill's folder below the home folder. */
	readonly segments: readonly string[];
}

/**
 * Where the skill is installed (agent skill, "Where it is installed"): Claude
 * Code's own skill folder, and the location that Codex and other agents share.
 * Each is a link to BaseHalf's own copy.
 */
export const BASEHALF_AGENT_SKILL_TARGETS: readonly IBaseHalfAgentSkillTarget[] = [
	{ agent: 'claude', label: 'Claude Code', segments: ['.claude', 'skills', BASEHALF_AGENT_SKILL_NAME] },
	{ agent: 'shared', label: 'Codex', segments: ['.agents', 'skills', BASEHALF_AGENT_SKILL_NAME] }
];

/**
 * BaseHalf's own copy of the skill below the home folder, which the links
 * point at. Every BaseHalf on the machine, a development build included, uses
 * this one folder, outside the application bundle.
 */
export const BASEHALF_AGENT_SKILL_COPY_SEGMENTS: readonly string[] = ['.basehalf', 'agent-skill', BASEHALF_AGENT_SKILL_NAME];

/**
 * `linked`: a link to BaseHalf's own copy. `copy`: a folder, such as the copy
 * that an earlier release wrote there. `other`: a link to anywhere else, or a
 * file.
 */
export type BaseHalfAgentSkillState = 'missing' | 'linked' | 'copy' | 'other';

export function baseHalfAgentSkillState(entry: BaseHalfFileLinkEntry, copy: URI): BaseHalfAgentSkillState {
	switch (entry.kind) {
		case 'missing': return 'missing';
		case 'link': return isEqual(entry.target, copy) ? 'linked' : 'other';
		case 'folder': return 'copy';
		default: return 'other';
	}
}

export type BaseHalfAgentSkillOffer = 'install' | 'update';

/**
 * What to offer for the skill's states: nothing once a location is linked,
 * an update when an earlier copy is in every place, and otherwise an install.
 */
export function baseHalfAgentSkillOffer(states: readonly BaseHalfAgentSkillState[]): BaseHalfAgentSkillOffer | undefined {
	if (states.includes('linked')) {
		return undefined;
	}
	return states.includes('missing') ? 'install' : 'update';
}

function frontMatterOf(text: string): string | undefined {
	return /^---\n(?<fields>[\s\S]*?)\n---\n/.exec(text)?.groups?.fields;
}

/** The version a skill text states in its front matter, as a number; `undefined` when it states none. */
export function baseHalfAgentSkillVersion(text: string): number | undefined {
	const frontMatter = frontMatterOf(text);
	const version = frontMatter !== undefined ? /^[ \t]+version:[ \t]*"(?<number>\d+)"[ \t]*$/m.exec(frontMatter)?.groups?.number : undefined;
	return version !== undefined ? Number(version) : undefined;
}

/**
 * Whether a text is BaseHalf's skill, of any version: its front matter names
 * `basehalf` and states a version. Only such a copy, which an earlier release
 * wrote, is BaseHalf's to replace or remove (agent skill, "Installing and
 * removing").
 */
export function baseHalfIsAgentSkillText(text: string): boolean {
	const frontMatter = frontMatterOf(text);
	return frontMatter !== undefined && new RegExp(`^name:[ \\t]*${BASEHALF_AGENT_SKILL_NAME}[ \\t]*$`, 'm').test(frontMatter) && baseHalfAgentSkillVersion(text) !== undefined;
}

/**
 * Whether a folder in an agent's own folder is a copy of BaseHalf's skill,
 * which an earlier release or an installer of skills left there (agent
 * skill, "Installing and removing"): its `SKILL.md` is BaseHalf's skill, of
 * any version, and every other entry is a file that this `SKILL.md` names.
 * Only such a copy is BaseHalf's to replace or remove.
 */
export function baseHalfIsAgentSkillFolder(skill: string, entries: readonly { readonly name: string; readonly isFile: boolean }[]): boolean {
	if (!baseHalfIsAgentSkillText(skill)) {
		return false;
	}
	// The copy says its own files: a copy of another version has others.
	const named = baseHalfAgentSkillNamedFiles(skill);
	return entries.every(entry => entry.isFile && (entry.name === BASEHALF_AGENT_SKILL_FILE_NAME || named.includes(entry.name)));
}

/** What BaseHalf adds to a name for the temporary file of a write into its own copy. */
export const BASEHALF_AGENT_SKILL_TEMPORARY_POSTFIX = '.basehalf-tmp-';

/**
 * Whether a file of BaseHalf's own copy is left as it is whatever the skill
 * holds: a file whose name begins with a dot is the system's, and a
 * temporary file can be another BaseHalf's write that has not ended (agent
 * skill, "Keeping it current").
 */
export function baseHalfAgentSkillCopyLeaves(name: string): boolean {
	return name.startsWith('.') || name.includes(BASEHALF_AGENT_SKILL_TEMPORARY_POSTFIX);
}

/** What brings BaseHalf's own copy to the bundled skill. */
export interface IBaseHalfAgentSkillCopyChanges {
	/** The files to write, in their order: `SKILL.md` last, so that it never names a file that is not there yet. */
	readonly write: readonly IBaseHalfAgentSkillFile[];
	/** The files of an earlier text that the skill no longer has, removed after the writes. */
	readonly remove: readonly string[];
}

/**
 * What BaseHalf's own copy takes of the bundled skill (agent skill, "Keeping
 * it current"), from the text of each of its files by name, `''` for one
 * that cannot be read: each file of the skill that is missing or holds other
 * bytes, and the removal of each other file but those the copy leaves.
 * Nothing when its `SKILL.md` states a higher version, so that an older
 * BaseHalf never writes over the skill of a newer one or takes away a file
 * of it.
 */
export function baseHalfAgentSkillCopyChanges(copy: ReadonlyMap<string, string>): IBaseHalfAgentSkillCopyChanges {
	const skill = copy.get(BASEHALF_AGENT_SKILL_FILE_NAME);
	const version = skill === undefined ? undefined : baseHalfAgentSkillVersion(skill);
	if (version !== undefined && version > Number(BASEHALF_AGENT_SKILL_VERSION)) {
		return { write: [], remove: [] };
	}
	const [entry, ...beside] = BASEHALF_AGENT_SKILL_FILES;
	return {
		write: [...beside, entry].filter(file => copy.get(file.name) !== file.text),
		remove: [...copy.keys()].filter(name => !baseHalfAgentSkillCopyLeaves(name) && !BASEHALF_AGENT_SKILL_FILES.some(file => file.name === name))
	};
}

export interface IBaseHalfAgentSkillLocation extends IBaseHalfAgentSkillTarget {
	/** The skill's folder in the agent's own folder. */
	readonly resource: URI;
	readonly state: BaseHalfAgentSkillState;
}

export interface IBaseHalfAgentSkillInstallResult {
	readonly installed: readonly IBaseHalfAgentSkillTarget[];
	/** Locations that could not be written, each with a plain reason. */
	readonly failed: readonly { readonly target: IBaseHalfAgentSkillTarget; readonly reason: string }[];
}

export const IBaseHalfAgentSkillService = createDecorator<IBaseHalfAgentSkillService>('baseHalfAgentSkillService');

/**
 * Installs the BaseHalf agent skill into the agents' own skill folders in the
 * user's home folder, only when the user asks, as links to BaseHalf's own
 * copy, and keeps that copy at the bundled text. Nothing is ever written into
 * a workspace.
 */
export interface IBaseHalfAgentSkillService {
	readonly _serviceBrand: undefined;

	/** Whether this window can install the skill: a local desktop window. */
	readonly available: boolean;
	/** Fires after this window installed or removed the skill. */
	readonly onDidChange: Event<void>;
	/** The state of the skill at each location. */
	inspect(): Promise<readonly IBaseHalfAgentSkillLocation[]>;
	/** Whether the skill is installed for an agent, in any state but missing. */
	isInstalledFor(agent: BaseHalfAgentSkillAgent): Promise<boolean>;
	/** While a location is linked, writes the bundled skill into BaseHalf's own copy, unless the copy holds it or its `SKILL.md` states a higher version. */
	refresh(): Promise<void>;
	/** Writes BaseHalf's own copy and links every location to it. */
	install(): Promise<IBaseHalfAgentSkillInstallResult>;
	/** Removes the links, earlier copies, and BaseHalf's own copy. Resolves `false` when nothing was installed. */
	remove(): Promise<boolean>;
}
