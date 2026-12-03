/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { Event } from '../../../../base/common/event.js';
import { hasKey } from '../../../../base/common/types.js';
import { URI } from '../../../../base/common/uri.js';
import { localize } from '../../../../nls.js';
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';
import { BaseHalfItemKindIcon, baseHalfItemDisplayName, baseHalfItemIcon } from '../../workspace/common/basehalfItems.js';
import { BASEHALF_AGENT_SELECTION_TEXT_LIMIT } from './basehalfSelectionLines.js';

/** Where the record is, below a workspace folder (the selection agents can see, "The record"). */
export const BASEHALF_AGENT_SELECTION_SEGMENTS: readonly string[] = ['.bh', 'cache', 'selection.yaml'];

export { BASEHALF_AGENT_SELECTION_TEXT_LIMIT };

/** How long the selection has to settle before the record is written. */
export const BASEHALF_AGENT_SELECTION_WRITE_DELAY_MS = 200;

/** A card of the canvas, by its path relative to the workspace folder. */
export interface IBaseHalfAgentSelectionCard {
	readonly path: string;
	readonly isFolder: boolean;
	/** The name and glyph its caption shows, when the canvas knows them. */
	readonly caption?: IBaseHalfAgentSelectionCaption;
	/** The card is a draft: its path is the one its file will have, and no file is there yet. */
	readonly draft?: true;
}

export interface IBaseHalfAgentSelectionCaption {
	readonly name: string;
	readonly icon: BaseHalfAgentSelectionIcon;
}

/** Text selected in a note, on its card or in Card Detail. */
export interface IBaseHalfAgentSelectionText {
	/** The note, relative to the workspace folder. */
	readonly path: string;
	/** The first and last line of the note's file that hold the selection, from 1. */
	readonly firstLine: number;
	readonly lastLine: number;
	/** The selected text as the note shows it: no Markdown marks, one line break between blocks. */
	readonly text: string;
	/** The lines are of the file's earlier version, as on the left side of its Changes view, not of the file now. */
	readonly committed?: boolean;
}

/** Text selected in a PDF or a book in Card Detail (PDFs and books, "What agents can see"). */
export interface IBaseHalfAgentSelectionDocumentText {
	/** The PDF or the book, relative to the workspace folder. */
	readonly path: string;
	/** The first and last page of a PDF that hold the selection, from 1. */
	readonly pages?: { readonly first: number; readonly last: number };
	/** The entry of a book's contents that the selection begins in, when the book has one there. */
	readonly chapter?: string;
	/** The selected text as the reader shows it. */
	readonly text: string;
}

/** A comment of a PDF, a book, or a note whose note is open in Card Detail (comments, "Agents"). */
export interface IBaseHalfAgentSelectionComment {
	/** The file of the comment, relative to the workspace folder. */
	readonly path: string;
	/** The comment's id in its `comments.yaml`. */
	readonly comment: string;
	/** Its passage; none for a comment on a place of a page. */
	readonly quote?: string;
	/** Its words; empty for a highlight. */
	readonly text: string;
}

/** An object that is selected in a world. */
export interface IBaseHalfAgentSelectionWorldObject {
	/** The object by its name in the file. */
	readonly object: string;
	/**
	 * The file the steps of the object are in, for an object the world takes
	 * from another world file: relative to the workspace folder, as the path
	 * of the world is (worlds, "Objects from other files").
	 */
	readonly file?: string;
}

/** What is selected in a world: nothing of it for the world itself, an object, a face of an object, or several objects. */
export interface IBaseHalfAgentSelectionWorldPart extends Partial<IBaseHalfAgentSelectionWorldObject> {
	/** Several objects, in the order they were selected: nothing else is told with them (D215). */
	readonly objects?: readonly IBaseHalfAgentSelectionWorldObject[];
	/** The step that made the selected face, with the number of its copy: the face's name before its first dot. */
	readonly step?: string;
	/** The whole name of the selected face. */
	readonly face?: string;
	/** Where on the face the click hit, in the world's millimetres, to a thousandth. */
	readonly point?: readonly [number, number, number];
}

/** A world open in the world view of Card Detail, and what is selected in it (worlds, "The world view"). */
export interface IBaseHalfAgentSelectionWorld {
	/** The world file, relative to the workspace folder. */
	readonly path: string;
	readonly world: IBaseHalfAgentSelectionWorldPart;
}

/** What is selected on a board: nothing of it for the board itself, a part, or a net, with the pin for a pad. */
export interface IBaseHalfAgentSelectionBoardPart {
	/** The selected part by its name in the file: `U1`. */
	readonly part?: string;
	/** The net of the selected pad, trace, or via, by its name in the file. */
	readonly net?: string;
	/** The pin of the selected pad, as a net of the file names it: `U1.VIN`. */
	readonly pin?: string;
	/** Where the click hit, in the board's millimetres, to a thousandth. */
	readonly point?: readonly [number, number];
	/** The view the selection was made in, where it is the board's schematic: a click there hits no place of the board, and has no point (D194). */
	readonly view?: 'schematic';
}

/** A board open in the board view of Card Detail, and what is selected on it (boards, "The board view"). */
export interface IBaseHalfAgentSelectionBoard {
	/** The board file, relative to the workspace folder. */
	readonly path: string;
	readonly board: IBaseHalfAgentSelectionBoardPart;
}

/** What a view of Card Detail tells of its selection: text, an open comment, a part of a world, or a part of a board. */
export type BaseHalfAgentSelectionDetail = IBaseHalfAgentSelectionText | IBaseHalfAgentSelectionDocumentText | IBaseHalfAgentSelectionComment | IBaseHalfAgentSelectionWorld | IBaseHalfAgentSelectionBoard;

/**
 * What the view of Card Detail that is shown told of its selection, as the
 * parts of the selection it fills. `detailPath` is the file Card Detail
 * shows: what a view told of another file, as of the one it showed before,
 * counts for nothing.
 */
export function baseHalfAgentSelectionOfDetail(told: BaseHalfAgentSelectionDetail | undefined, detailPath: string): Pick<IBaseHalfAgentSelectionInput, 'text' | 'comment' | 'world' | 'board'> {
	if (!told || told.path !== detailPath) {
		return {};
	}
	if (hasKey(told, { comment: true })) {
		return { comment: told };
	}
	if (hasKey(told, { world: true })) {
		return { world: told };
	}
	if (hasKey(told, { board: true })) {
		return { board: told };
	}
	return { text: told };
}

/**
 * What a window knows of the user's selection. Paths are relative to
 * `workspaceFolder`, with forward slashes; the workspace folder itself is `.`.
 */
export interface IBaseHalfAgentSelectionInput {
	readonly workspaceFolder: URI;
	/** The name of the workspace folder, for a canvas of the workspace folder itself. */
	readonly workspaceFolderName: string;
	/** The folder whose canvas is shown. */
	readonly folderPath: string;
	/** The selected cards of that canvas, in the canvas's list order. */
	readonly cards: readonly IBaseHalfAgentSelectionCard[];
	/** The card that Card Detail shows, while it is open. */
	readonly detail?: IBaseHalfAgentSelectionCard;
	/** Text selected in the note being edited, on its card or in Card Detail, or in the PDF or the book Card Detail shows. */
	readonly text?: IBaseHalfAgentSelectionText | IBaseHalfAgentSelectionDocumentText;
	/** The comment whose note is open in Card Detail. */
	readonly comment?: IBaseHalfAgentSelectionComment;
	/** The world that the world view of Card Detail shows, and what is selected in it. */
	readonly world?: IBaseHalfAgentSelectionWorld;
	/** The board that the board view of Card Detail shows, and what is selected on it. */
	readonly board?: IBaseHalfAgentSelectionBoard;
}

/** What is recorded (the selection agents can see, "What is recorded"). */
export type BaseHalfAgentSelection =
	| { readonly selected: 'folder'; readonly path: string; readonly name: string }
	| { readonly selected: 'card'; readonly path: string; readonly isFolder: boolean; readonly caption?: IBaseHalfAgentSelectionCaption; readonly draft?: true }
	| { readonly selected: 'cards'; readonly paths: readonly string[] }
	| {
		readonly selected: 'text';
		readonly path: string;
		/** The lines of a note's file. */
		readonly firstLine?: number;
		readonly lastLine?: number;
		/** The lines are of the file's earlier version, not of the file now. */
		readonly committed?: boolean;
		/** The pages of a PDF. */
		readonly firstPage?: number;
		readonly lastPage?: number;
		/** The chapter of a book. */
		readonly chapter?: string;
		readonly text: string;
		readonly cut: boolean;
	}
	| { readonly selected: 'comment'; readonly path: string; readonly comment: string; readonly quote?: string; readonly text: string }
	| ({ readonly selected: 'world'; readonly path: string; readonly caption?: IBaseHalfAgentSelectionCaption } & IBaseHalfAgentSelectionWorldPart)
	| ({ readonly selected: 'board'; readonly path: string; readonly caption?: IBaseHalfAgentSelectionCaption } & IBaseHalfAgentSelectionBoardPart);

/**
 * The rule: selected text wins, then the world or the board Card Detail
 * shows in its own view, then the card Card Detail shows, then the selected
 * cards, then the folder of the canvas.
 */
export function baseHalfAgentSelectionFor(input: IBaseHalfAgentSelectionInput): BaseHalfAgentSelection {
	// An open comment is what the user is on (comments, "Agents").
	if (input.comment) {
		const cutText = (value: string) => value.length > BASEHALF_AGENT_SELECTION_TEXT_LIMIT ? value.slice(0, /[\ud800-\udbff]/.test(value.charAt(BASEHALF_AGENT_SELECTION_TEXT_LIMIT - 1)) ? BASEHALF_AGENT_SELECTION_TEXT_LIMIT - 1 : BASEHALF_AGENT_SELECTION_TEXT_LIMIT) : value;
		return {
			selected: 'comment',
			path: input.comment.path,
			comment: input.comment.comment,
			...(input.comment.quote ? { quote: cutText(input.comment.quote) } : {}),
			text: cutText(input.comment.text)
		};
	}
	// Text that is only white space, such as a selected image or line break, shows nothing.
	if (input.text && input.text.text.trim().length > 0) {
		const cut = input.text.text.length > BASEHALF_AGENT_SELECTION_TEXT_LIMIT;
		// A cut never splits a character in two.
		const limit = /[\ud800-\udbff]/.test(input.text.text.charAt(BASEHALF_AGENT_SELECTION_TEXT_LIMIT - 1)) ? BASEHALF_AGENT_SELECTION_TEXT_LIMIT - 1 : BASEHALF_AGENT_SELECTION_TEXT_LIMIT;
		const place = hasKey(input.text, { firstLine: true })
			? { firstLine: input.text.firstLine, lastLine: input.text.lastLine, ...(input.text.committed ? { committed: true } : {}) }
			: {
				...(input.text.pages ? { firstPage: input.text.pages.first, lastPage: input.text.pages.last } : {}),
				...(input.text.chapter ? { chapter: input.text.chapter } : {})
			};
		return {
			selected: 'text',
			path: input.text.path,
			...place,
			text: cut ? input.text.text.slice(0, limit) : input.text.text,
			cut
		};
	}
	// A world in its view is recorded as a world, with the part of it that is selected (worlds, "The world view").
	if (input.world) {
		const { objects, object, file, step, face, point } = input.world.world;
		const caption = input.detail?.path === input.world.path ? input.detail.caption : undefined;
		if (objects && objects.length > 0) {
			// Several objects, each with the file its steps are in where it has one.
			return {
				selected: 'world',
				path: input.world.path,
				...(caption ? { caption } : {}),
				objects: objects.map(each => ({ object: each.object, ...(each.file !== undefined ? { file: each.file } : {}) }))
			};
		}
		return {
			selected: 'world',
			path: input.world.path,
			...(caption ? { caption } : {}),
			...(object !== undefined ? { object } : {}),
			// The file belongs to the object: it is where the object's steps are.
			...(object !== undefined && file !== undefined ? { file } : {}),
			// A face is recorded whole or not at all: its step, its name, and the point.
			...(object !== undefined && step !== undefined && face !== undefined && point ? { step, face, point: [roundToThousandth(point[0]), roundToThousandth(point[1]), roundToThousandth(point[2])] as const } : {})
		};
	}
	// A board in its view is recorded as a board, with the part or the net that is selected on it (boards, "The board view").
	if (input.board) {
		const { part, net, pin, point, view } = input.board.board;
		const caption = input.detail?.path === input.board.path ? input.detail.caption : undefined;
		const selected = part !== undefined || net !== undefined || pin !== undefined;
		return {
			selected: 'board',
			path: input.board.path,
			...(caption ? { caption } : {}),
			// The schematic names itself, and a click there has no point on the board (D194).
			...(view ? { view } : {}),
			// A part, or a net with the pin of a pad: never both.
			...(part !== undefined ? { part } : { ...(net !== undefined ? { net } : {}), ...(pin !== undefined ? { pin } : {}) }),
			...(selected && point && !view ? { point: [roundToThousandth(point[0]), roundToThousandth(point[1])] as const } : {})
		};
	}
	const card = (selected: IBaseHalfAgentSelectionCard): BaseHalfAgentSelection => ({
		selected: 'card',
		path: selected.path,
		isFolder: selected.isFolder,
		...(selected.caption ? { caption: selected.caption } : {}),
		...(selected.draft ? { draft: true as const } : {})
	});
	if (input.detail) {
		return card(input.detail);
	}
	if (input.cards.length >= 2) {
		return { selected: 'cards', paths: input.cards.map(selected => selected.path) };
	}
	if (input.cards.length === 1) {
		return card(input.cards[0]);
	}
	const name = input.folderPath === '.' ? input.workspaceFolderName : input.folderPath.slice(input.folderPath.lastIndexOf('/') + 1);
	return { selected: 'folder', path: input.folderPath, name };
}

/** A length to a thousandth of a millimetre; what rounds to nothing is 0 and never -0. */
function roundToThousandth(value: number): number {
	const rounded = Math.round(value * 1000) / 1000;
	return Number.isFinite(rounded) && rounded !== 0 ? rounded : 0;
}

/**
 * The record's content: YAML whose strings are double-quoted scalars, which
 * JSON strings are. A comment says what the file is to an agent that finds it
 * without the skill.
 */
export function serializeBaseHalfAgentSelection(selection: BaseHalfAgentSelection): string {
	const lines = [
		'# What the user selected last in BaseHalf. BaseHalf rewrites this file; see the basehalf skill.',
		`selected: ${quote(selection.selected)}`
	];
	switch (selection.selected) {
		case 'folder':
			lines.push(`path: ${quote(selection.path)}`);
			break;
		case 'card':
			lines.push(`path: ${quote(selection.path)}`);
			// A draft is recorded by the path its file will have (the selection agents can see, "The record").
			if (selection.draft) {
				lines.push('draft: true');
			}
			break;
		case 'cards':
			lines.push('paths:', ...selection.paths.map(path => `  - ${quote(path)}`));
			break;
		case 'text':
			lines.push(`path: ${quote(selection.path)}`);
			// A note's text is on lines, a PDF's on pages, and a book's in a chapter.
			if (selection.firstLine !== undefined && selection.lastLine !== undefined) {
				lines.push(`first_line: ${selection.firstLine}`, `last_line: ${selection.lastLine}`);
			}
			if (selection.committed) {
				lines.push('committed: true');
			}
			if (selection.firstPage !== undefined && selection.lastPage !== undefined) {
				lines.push(`first_page: ${selection.firstPage}`, `last_page: ${selection.lastPage}`);
			}
			if (selection.chapter !== undefined) {
				lines.push(`chapter: ${quote(selection.chapter)}`);
			}
			lines.push(`text: ${quote(selection.text)}`);
			if (selection.cut) {
				lines.push('text_is_cut: true');
			}
			break;
		case 'comment':
			lines.push(`path: ${quote(selection.path)}`, `comment: ${quote(selection.comment)}`);
			if (selection.quote !== undefined) {
				lines.push(`quote: ${quote(selection.quote)}`);
			}
			lines.push(`text: ${quote(selection.text)}`);
			break;
		case 'world':
			lines.push(`path: ${quote(selection.path)}`);
			if (selection.objects !== undefined) {
				lines.push('objects:');
				for (const each of selection.objects) {
					lines.push(`  - object: ${quote(each.object)}`, ...(each.file !== undefined ? [`    file: ${quote(each.file)}`] : []));
				}
			}
			if (selection.object !== undefined) {
				lines.push(`object: ${quote(selection.object)}`);
				if (selection.file !== undefined) {
					lines.push(`file: ${quote(selection.file)}`);
				}
			}
			if (selection.step !== undefined && selection.face !== undefined && selection.point) {
				// The point is three numbers in millimetres, written as a list on its line.
				lines.push(`step: ${quote(selection.step)}`, `face: ${quote(selection.face)}`, `point: [${selection.point.join(', ')}]`);
			}
			break;
		case 'board':
			lines.push(`path: ${quote(selection.path)}`);
			if (selection.view !== undefined) {
				lines.push(`view: ${quote(selection.view)}`);
			}
			if (selection.part !== undefined) {
				lines.push(`part: ${quote(selection.part)}`);
			}
			if (selection.net !== undefined) {
				lines.push(`net: ${quote(selection.net)}`);
			}
			if (selection.pin !== undefined) {
				lines.push(`pin: ${quote(selection.pin)}`);
			}
			if (selection.point) {
				// The point is two numbers in millimetres, written as a list on its line.
				lines.push(`point: [${selection.point.join(', ')}]`);
			}
			break;
	}
	return `${lines.join('\n')}\n`;
}

/**
 * A YAML double-quoted scalar. A JSON string is one, except that YAML does not
 * allow some characters that JSON leaves as they are: those are escaped.
 */
function quote(value: string): string {
	return JSON.stringify(value).replace(/[\u007f-\u009f\u2028\u2029\ufffe\uffff]/g, character => `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

/** The icon of the status bar entry: an item's kind, a node's kind, several cards, or selected text. */
export type BaseHalfAgentSelectionIcon = BaseHalfItemKindIcon | 'presentation' | 'file' | 'cards' | 'selectedText' | 'comment';

/** What the status bar entry shows for a selection. */
export interface IBaseHalfAgentSelectionLabel {
	readonly icon: BaseHalfAgentSelectionIcon;
	/** The text after the icon; for several cards, their number. */
	readonly text: string;
	readonly count?: number;
}

/** Characters of selected text the entry is given; the rest would not fit. */
const LABEL_TEXT_LIMIT = 120;

export function baseHalfAgentSelectionLabel(selection: BaseHalfAgentSelection): IBaseHalfAgentSelectionLabel {
	switch (selection.selected) {
		case 'folder':
			return { icon: 'folder', text: selection.name };
		case 'card': {
			if (selection.caption) {
				return { icon: selection.caption.icon, text: selection.caption.name };
			}
			const name = selection.path.slice(selection.path.lastIndexOf('/') + 1);
			return { icon: baseHalfItemIcon(name, selection.isFolder), text: baseHalfItemDisplayName(name, selection.isFolder) };
		}
		case 'cards':
			return { icon: 'cards', text: '', count: selection.paths.length };
		case 'text':
			return { icon: 'selectedText', text: selection.text.slice(0, LABEL_TEXT_LIMIT * 4).replace(/\s+/g, ' ').trim().slice(0, LABEL_TEXT_LIMIT) };
		case 'comment':
			return { icon: 'comment', text: (selection.text.trim() || selection.quote || '').slice(0, LABEL_TEXT_LIMIT * 4).replace(/\s+/g, ' ').trim().slice(0, LABEL_TEXT_LIMIT) };
		case 'world': {
			// The world's own glyph, with the names of the object and the face that are selected, how many objects are, or the world's name.
			const name = selection.path.slice(selection.path.lastIndexOf('/') + 1);
			const icon = selection.caption?.icon ?? baseHalfItemIcon(name, false);
			if (selection.objects !== undefined) {
				return { icon, text: baseHalfWorldObjectsLabel(selection.objects.length) };
			}
			if (selection.object === undefined) {
				return { icon, text: selection.caption?.name ?? baseHalfItemDisplayName(name, false) };
			}
			return { icon, text: baseHalfWorldPartLabel(selection.object, selection.face).slice(0, LABEL_TEXT_LIMIT) };
		}
		case 'board': {
			// The board's own glyph, with the name of the part or of the net and the pin that are selected, or the board's name.
			const name = selection.path.slice(selection.path.lastIndexOf('/') + 1);
			const icon = selection.caption?.icon ?? baseHalfItemIcon(name, false);
			const part = baseHalfBoardPartLabel(selection);
			return { icon, text: part === undefined ? selection.caption?.name ?? baseHalfItemDisplayName(name, false) : part.slice(0, LABEL_TEXT_LIMIT) };
		}
	}
}

/** How several selected objects are named in one line, in the status bar and in the world view alike. */
export function baseHalfWorldObjectsLabel(count: number): string {
	return localize('basehalf.agentSelection.worldObjects', "{0} objects", count);
}

/** How a selected object and its face are named in one line, in the status bar and in the world view alike. */
export function baseHalfWorldPartLabel(object: string, face: string | undefined): string {
	return face === undefined ? object : `${object}: ${face}`;
}

/**
 * How what is selected on a board is named in one line, in the status bar
 * and for what reads the window aloud: a part by its name, a net by its
 * name, and a pad as its net and its pin, `GND: U1.GND`. Nothing while the
 * board itself is selected.
 */
export function baseHalfBoardPartLabel(selected: IBaseHalfAgentSelectionBoardPart): string | undefined {
	if (selected.part !== undefined) {
		return selected.part;
	}
	if (selected.net !== undefined) {
		return selected.pin === undefined ? selected.net : `${selected.net}: ${selected.pin}`;
	}
	return selected.pin;
}

export const IBaseHalfAgentSelectionService = createDecorator<IBaseHalfAgentSelectionService>('baseHalfAgentSelectionService');

/**
 * Keeps the record of what the user selected last in this window, and tells
 * the status bar what it holds (the selection agents can see).
 */
export interface IBaseHalfAgentSelectionService {
	readonly _serviceBrand: undefined;

	/** What the record holds now, or `undefined` while there is none. */
	readonly current: BaseHalfAgentSelection | undefined;
	readonly onDidChange: Event<BaseHalfAgentSelection | undefined>;

	/** The selection of the canvas and of Card Detail. `undefined` when no canvas is shown. */
	update(input: IBaseHalfAgentSelectionInput | undefined): void;
}
