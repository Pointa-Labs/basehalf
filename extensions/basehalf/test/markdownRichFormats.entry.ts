/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The page of Rich's bundle test (test.markdownRichFormats.mts). It builds the
// editor of a note as Card Detail builds it: the note's schema, collaboration
// over Yjs, Rich's undo, and the load and the save through the projection.
// The parts of the test are plain functions at the end of this file; the
// runner calls each by name, on an editor of its own.

import '@blocknote/core/fonts/inter.css';
import '@blocknote/mantine/style.css';
import '../markdown-rich-src/editor.css';

import { BlockNoteEditor, type ExtensionFactoryInstance } from '@blocknote/core';
import { SuggestionMenu } from '@blocknote/core/extensions';
import { en, zh } from '@blocknote/core/locales';
import { BlockNoteView } from '@blocknote/mantine';
import { AllSelection, TextSelection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { ySyncPluginKey, yUndoPluginKey } from 'y-prosemirror';
import { Doc as YDoc, type UndoManager, type XmlFragment } from 'yjs';
import {
	BASEHALF_RAW_PASSTHROUGH_BLOCK,
	buildBaseHalfMarkdownLoadProjection,
	createBaseHalfMarkdownNote,
	spliceBaseHalfMarkdownSave,
	splitBaseHalfMarkdownFrontmatter,
	type IBaseHalfMarkdownEditorApi,
	type IBaseHalfMarkdownNote,
	type IBaseHalfMarkdownReuseEntry,
} from '../../../src/vs/workbench/basehalf/markdown/common/basehalfMarkdownProjection.js';
import { joinBaseHalfMarkdownRichFrontmatter } from '../../../src/vs/workbench/basehalf/markdown/common/basehalfMarkdownRichSession.js';
import type { IBaseHalfMarkdownRichFileLink } from '../../../src/vs/workbench/basehalf/markdown/common/basehalfMarkdownRichWebviewProtocol.js';
import { baseHalfNoteFileLinks } from '../../../src/vs/workbench/basehalf/markdown/common/basehalfNoteMarkdownHtml.js';
import { makeBaseHalfAdhdDecorationExtension } from '../markdown-rich-src/adhdDecorations.js';
import { createBaseHalfNoteEditorApi } from '../markdown-rich-src/noteConversions.js';
import { createCanvasMarkdownInlineEditor } from '../canvas-markdown-inline-src/canvasMarkdownInline.js';
import { installBaseHalfNoteCopy } from '../markdown-rich-src/noteCopy.js';
import { addBaseHalfNoteFile, installBaseHalfNoteResizeUnderZoom, makeBaseHalfNoteFileDropExtension, type BaseHalfNoteItemsRequest, type IBaseHalfNoteItems, type IBaseHalfNoteStoredFile } from '../markdown-rich-src/noteMedia.js';
import { createBaseHalfNoteAddedLine, type IBaseHalfNoteAddedLine } from '../markdown-rich-src/noteAddedLine.js';
import { BaseHalfFileLinkMenu, BaseHalfNoteBlockMenu } from '../markdown-rich-src/noteBlockMenu.js';
import { baseHalfMarkdownPathHref } from '../../../src/vs/workbench/basehalf/markdown/common/basehalfNoteMarkdownText.js';
import { normalizeBaseHalfNote } from '../markdown-rich-src/noteNormalizer.js';
import { installBaseHalfNoteBlockIndex } from '../markdown-rich-src/noteBlockIndex.js';
import { baseHalfNotePasteHandler, installBaseHalfNotePaste, makeBaseHalfNotePasteHandler } from '../markdown-rich-src/notePaste.js';
import { makeBaseHalfNoteShapeExtension } from '../markdown-rich-src/noteShape.js';
import { baseHalfNoteTitleLineStart, baseHalfNoteTitleOnlyEnd, makeBaseHalfNoteTitleLineExtension } from '../markdown-rich-src/noteTitleLine.js';
import { baseHalfNoteSchema, renderedNote } from '../markdown-rich-src/noteSchema.js';
import { baseHalfNoteToggleState, installBaseHalfNoteToggleState } from '../markdown-rich-src/noteToggleState.js';
import { createBaseHalfNoteUndo, type IBaseHalfNoteUndo } from '../markdown-rich-src/noteUndo.js';
import { makeBaseHalfSelectionRevealExtension } from '../markdown-rich-src/selectionRevealDecorations.js';
import { baseHalfNoteCommentFollowUps, makeBaseHalfNoteCommentsExtension, setBaseHalfNoteComments } from '../markdown-rich-src/noteComments.js';
import { CommentNotes } from '../content-viewer-src/reader/commentNotes.js';
import type { BaseHalfCommentColor, IBaseHalfComment, IBaseHalfCommentReply } from '../../../src/vs/workbench/basehalf/comments/common/basehalfComments.js';

/**
 * How the test runs Rich: `basehalf`, as BaseHalf builds Rich, or `baseline`
 * (BASEHALF_FORMATS_BASELINE=1), with BlockNote's own reader and writer and
 * none of D110's extensions, as Rich ran before D110, so that a part shows
 * what it catches in the editor before D110.
 */
export type NoteFormatsMode = 'basehalf' | 'baseline';

/** The note's folder in the store of the test's workspace, which holds the note's folder `notes/`. */
const NOTE_STORE = '../.bh/attachments/7k3f9q2m1x';

/** The files put into a note, by their names, in the order the host was asked to keep them. */
const uploads: string[] = [];

/**
 * The copy of a file put into a note, as the host makes it (files in notes,
 * rules 10 and 12): in the note's folder in the store, a picture copied
 * without a name named by the time. A name that starts with `fail` cannot be
 * copied, and one that starts with `slow` takes 300 ms.
 */
async function uploadTestFile(file: File): Promise<IBaseHalfNoteStoredFile> {
	uploads.push(file.name);
	if (file.name.startsWith('slow')) {
		await new Promise(resolve => setTimeout(resolve, 300));
	}
	if (file.name.startsWith('fail')) {
		throw new Error(`Could not add ${file.name}: the disk is full.`);
	}
	const name = file.name === 'image.png' && file.type === 'image/png' ? 'untitled 2026-11-03 15.30.12.png' : file.name;
	return { props: { url: `${NOTE_STORE}/${baseHalfMarkdownPathHref(name)}`, name } };
}

/** What the host was asked for items, and what it answers next: none, as for a clipboard of text, until a check sets them. */
const itemRequests: { readonly source: 'paste' | 'drop' | 'rebase'; readonly uris?: readonly string[]; readonly files?: readonly string[] }[] = [];

/** What Rich gave the host to put on the clipboard as files (files in notes, rule 35). */
const copiedFiles: { readonly files: readonly string[]; readonly text: string; readonly mark: string }[] = [];

/** The note the test's editor holds, as editor.tsx knows it, and as Rich's copy names it. */
const noteNow = { resource: 'file:///workspace/notes/a.md' };
const itemsAnswer: { next?: IBaseHalfNoteItems; delay?: number } = {};

/**
 * The host's answer to a paste or a drop of items (files in notes, rules 12
 * and 15), as the card's host gives it after it linked or cloned them.
 */
const requestTestItems: BaseHalfNoteItemsRequest = async (source, dropped) => {
	const { uris, files } = (dropped ?? {}) as { readonly uris?: readonly string[]; readonly files?: readonly File[] };
	itemRequests.push({ source, ...(uris ? { uris: [...uris] } : {}), ...(files ? { files: files.map(file => file.name) } : {}) });
	if (itemsAnswer.delay) {
		await new Promise(resolve => setTimeout(resolve, itemsAnswer.delay));
	}
	if (source === 'rebase' && uris) {
		// The host's links from the note now: a stored file of another note cloned into its folder, the rest relative.
		const folder = noteNow.resource.slice(0, noteNow.resource.lastIndexOf('/') + 1);
		return {
			items: uris.map(uri => ({ kind: 'file', url: uri.includes('/.bh/attachments/') ? `${NOTE_STORE}/${uri.split('/').pop()}` : uri.startsWith(folder) ? uri.slice(folder.length) : `../${uri.slice('file:///workspace/'.length)}`, name: 'x' })),
			failures: [],
		};
	}
	return itemsAnswer.next;
};

/** The folder of the note the test opens. Nothing is served there, so a picture of a note loads nothing. */
const NOTE_FOLDER = `${location.origin}/notes/`;

/** The editor of a note, as Card Detail creates it (useCreateBlockNote in editor.tsx). */
function createNoteEditor(fragment: XmlFragment, extensions: readonly ExtensionFactoryInstance[], uploadFile: (file: File) => Promise<IBaseHalfNoteStoredFile>, pasteHandler?: typeof baseHalfNotePasteHandler) {
	return BlockNoteEditor.create({
		schema: baseHalfNoteSchema,
		dictionary: en,
		uploadFile,
		...(pasteHandler ? { pasteHandler } : {}),
		resolveFileUrl: async url => !url || /^(?:[a-z][a-z0-9+.-]*:|#)/i.test(url) ? url : new URL(url, NOTE_FOLDER).toString(),
		extensions: [makeBaseHalfAdhdDecorationExtension(), makeBaseHalfSelectionRevealExtension(), ...extensions],
		collaboration: {
			fragment,
			user: { name: 'BaseHalf', color: 'var(--vscode-textLink-foreground)' },
		},
	});
}

type NoteEditor = ReturnType<typeof createNoteEditor>;

/** BlockNote's view of a note's blocks: createElement cannot infer the schema of the generic view itself. */
const NoteView = BlockNoteView<typeof baseHalfNoteSchema.blockSchema, typeof baseHalfNoteSchema.inlineContentSchema, typeof baseHalfNoteSchema.styleSchema>;

/** BlockNote's own reader and writer, as Rich read and wrote a note before D110, under the projection of D110. */
function blockNoteEditorApi(editor: NoteEditor): IBaseHalfMarkdownEditorApi {
	const decoder = document.createElement('textarea');
	return {
		tryParseMarkdownToBlocks: markdown => editor.tryParseMarkdownToBlocks(markdown),
		writeBlock: block => editor.blocksToMarkdownLossy([block] as Parameters<typeof editor.blocksToMarkdownLossy>[0]).trimEnd(),
		decodeCharacterReferences: text => {
			decoder.innerHTML = text.replace(/</g, '&lt;');
			return decoder.value;
		},
	};
}

interface INoteFormatsModeSetup {
	/** The reader and the writer of a note's blocks. */
	readonly editorApi: (editor: NoteEditor) => IBaseHalfMarkdownEditorApi;
	/** Extensions of the editor besides those Rich has always had, made for each editor. */
	readonly extensions: () => readonly ExtensionFactoryInstance[];
	/** Rich's paste, as editor.tsx installs it (notePaste.ts), or the editor's own. */
	readonly paste?: { readonly handler: typeof baseHalfNotePasteHandler; install(editor: NoteEditor, api: IBaseHalfMarkdownEditorApi): void };
	/** Rich's copy, as editor.tsx installs it (noteCopy.ts): what removes it. */
	readonly copy?: (editor: NoteEditor) => () => void;
	/** Rich's index of blocks by their ids, as editor.tsx installs it (noteBlockIndex.ts). */
	readonly blockIndex?: (editor: NoteEditor) => void;
}

/**
 * What each mode runs. BaseHalf's mode takes D110's reader and writer
 * (noteConversions.ts) and, when they land, its extensions (noteShape.ts,
 * noteToggleState.ts); the baseline keeps BlockNote's and none.
 */
/** The addresses of the links that the note's keys opened, in order. */
const openedLinks: string[] = [];

/** Rich's undo of the note open now, and whether a load reads it: the shape extension asks for them as editor.tsx's does. */
const openNow: { history?: IBaseHalfNoteUndo; reading: boolean } = { reading: false };

/** How often an edit told the comments of the note that their passages may have to be quoted anew. */
const noteCommentEdits = { count: 0 };

const MODES: Record<NoteFormatsMode, INoteFormatsModeSetup> = {
	basehalf: {
		editorApi: editor => createBaseHalfNoteEditorApi(editor),
		// As editor.tsx's: every note starts with its title line (note title, D136).
		extensions: () => [makeBaseHalfNoteTitleLineExtension({ placeholder: 'Title' }), makeBaseHalfNoteShapeExtension({
			openLink: href => openedLinks.push(href),
			undoManager: () => openNow.history?.ensure(),
			reading: () => openNow.reading,
		}), makeBaseHalfNoteFileDropExtension({ requestItems: requestTestItems }), makeBaseHalfNoteCommentsExtension({
			hover: () => undefined,
			leave: () => undefined,
			open: () => undefined,
			changed: () => noteCommentEdits.count++,
		}, { comment: 'Comment', passageNotFound: 'Passage not found' })],
		paste: { handler: makeBaseHalfNotePasteHandler(requestTestItems, () => noteNow.resource), install: (editor, api) => installBaseHalfNotePaste(editor, api) },
		copy: editor => installBaseHalfNoteCopy(editor, document.body, () => noteNow.resource, (files, text, mark) => copiedFiles.push({ files: [...files], text, mark })),
		blockIndex: editor => installBaseHalfNoteBlockIndex(editor),
	},
	baseline: { editorApi: blockNoteEditorApi, extensions: () => [] },
};

/** A block in short, for a check: its type, its text, and its children. */
export interface IShortBlock {
	readonly type: string;
	readonly text?: string;
	readonly children?: readonly IShortBlock[];
}

/** One step of real input, which the runner gives the page with the browser's own events (page.exposeFunction). */
interface IInputStep {
	readonly device: 'keyboard' | 'mouse';
	readonly method: string;
	readonly args: readonly unknown[];
}

function input(step: IInputStep): Promise<void> {
	return (globalThis as unknown as { baseHalfFormatsInput(step: IInputStep): Promise<void> }).baseHalfFormatsInput(step);
}

/** What a part works with: a note open in a fresh editor, and the means to load, save, type, and check. */
export interface INoteFormatsTest {
	readonly mode: NoteFormatsMode;
	readonly editor: NoteEditor;
	/** The shared document of the note, as the host's replica holds it. */
	readonly fragment: XmlFragment;
	/** Rich's undo (noteUndo.ts). */
	readonly history: IBaseHalfNoteUndo;
	/** The line of the add button (noteAddedLine.ts), for what the menu of blocks in a note does. */
	readonly addedLine: IBaseHalfNoteAddedLine;
	/** The reader and the writer of this mode. */
	readonly api: IBaseHalfMarkdownEditorApi;
	/** Whether the editor's view was made anew when it became editable, as Card Detail's is after the first load. */
	readonly mountedAgain: boolean;
	/** Loads a note as Card Detail loads it into an open editor: the projection, the blocks replaced, and no step of undo. */
	load(content: string): Promise<void>;
	/** The note as Rich would write it now. */
	save(): Promise<string>;
	/** Runs Undo or Redo as Card Detail's command (and Mod+Z) runs it. */
	command(command: 'undo' | 'redo'): boolean;
	/** The blocks of the note, without the empty title line that Rich adds above a note that does not begin with a heading. */
	document(): NoteEditor['document'];
	/** The blocks of the note in short, as `document` gives them. */
	blocks(): IShortBlock[];
	/**
	 * Puts the caret at the start or the end of the first text that matches,
	 * or of the block at that index of the note, and gives the editor the
	 * keyboard.
	 */
	caret(target: string | number, edge?: 'start' | 'end'): void;
	readonly keyboard: {
		type(text: string): Promise<void>;
		insertText(text: string): Promise<void>;
		press(key: string): Promise<void>;
		down(key: string): Promise<void>;
		up(key: string): Promise<void>;
	};
	readonly mouse: {
		click(x: number, y: number): Promise<void>;
		move(x: number, y: number, steps?: number): Promise<void>;
		down(): Promise<void>;
		up(): Promise<void>;
	};
	/** Waits for frames of the page: what a key or a click changes is drawn by then. */
	frames(count?: number): Promise<void>;
	/** Records a check: the runner asserts that `actual` deep-equals `expected`. */
	check(name: string, actual: unknown, expected: unknown): void;
	/** Records a value to print, such as a time. */
	log(name: string, value: unknown): void;
}

export interface INoteFormatsPartResult {
	readonly checks: { readonly name: string; readonly actual: unknown; readonly expected: unknown }[];
	readonly logs: { readonly name: string; readonly value: unknown }[];
	error?: string;
	milliseconds: number;
}

function nextFrame(): Promise<void> {
	return new Promise(resolve => requestAnimationFrame(() => resolve()));
}

async function until(what: string, condition: () => boolean, timeout = 5000): Promise<void> {
	const end = performance.now() + timeout;
	while (!condition()) {
		if (performance.now() > end) {
			throw new Error(`Timed out waiting until ${what}.`);
		}
		await nextFrame();
	}
}

/** The editor's view once it is in the page and Yjs is bound to it; before its mount the editor has only a stand-in. */
function mountedView(editor: NoteEditor): EditorView | undefined {
	try {
		const view = editor.prosemirrorView;
		const sync = ySyncPluginKey.getState(view.state) as { binding?: { prosemirrorView?: unknown } } | undefined;
		return view.dom.isConnected && sync?.binding?.prosemirrorView === view ? view : undefined;
	} catch {
		return undefined;
	}
}

function inlineText(content: readonly unknown[]): string {
	return content.map(item => {
		const { text, content: inner } = item as { readonly text?: unknown; readonly content?: unknown };
		return typeof text === 'string' ? text : Array.isArray(inner) ? inlineText(inner) : '';
	}).join('');
}

function shortBlocks(blocks: readonly unknown[]): IShortBlock[] {
	return blocks.map(block => {
		const { type, content, children } = block as { readonly type: string; readonly content?: unknown; readonly children?: readonly unknown[] };
		return {
			type,
			...(Array.isArray(content) ? { text: inlineText(content) } : {}),
			...(children && children.length > 0 ? { children: shortBlocks(children) } : {}),
		};
	});
}

interface IOpenNote {
	readonly test: INoteFormatsTest;
	dispose(): void;
}

/**
 * Opens a note as Card Detail does: the editor is mounted read-only, the host's
 * first payload is loaded, and the editor is mounted again, editable. That
 * second mount tears the plugin views down and builds them again, which is
 * what Rich's undo has to outlive.
 */
async function openNote(mode: NoteFormatsMode, result: INoteFormatsPartResult, blockMenu: boolean): Promise<IOpenNote> {
	const setup = MODES[mode];
	const ydoc = new YDoc();
	// The fragment name of editor.tsx (BLOCKNOTE_FRAGMENT_NAME).
	const fragment = ydoc.getXmlFragment('bn');
	const editor = createNoteEditor(fragment, setup.extensions(), uploadTestFile, setup.paste?.handler);
	const api = setup.editorApi(editor);
	setup.paste?.install(editor, api);
	setup.blockIndex?.(editor);
	const offCopy = setup.copy?.(editor);
	const history = createBaseHalfNoteUndo(editor);
	openNow.history = history;
	const addedLine = createBaseHalfNoteAddedLine(editor, () => history.ensure());
	// As editor.tsx's change listener, which keeps the undo manager live first.
	const offChange = editor.onChange(() => {
		history.ensure();
	});
	const note: { frontmatter: string; byId: ReadonlyMap<string, IBaseHalfMarkdownReuseEntry>; note: IBaseHalfMarkdownNote } = { frontmatter: '', byId: new Map(), note: createBaseHalfMarkdownNote('') };
	renderedNote.baseUri = NOTE_FOLDER;

	// The page of Card Detail's webview, as editor.tsx lays it out.
	const shell = document.createElement('div');
	shell.className = 'basehalf-markdown-rich surface-detail';
	const portal = document.createElement('div');
	portal.className = 'basehalf-markdown-rich-portal bn-root bn-mantine';
	const scroll = document.createElement('div');
	scroll.className = 'basehalf-markdown-rich-scroll';
	const page = document.createElement('div');
	page.className = 'basehalf-markdown-rich-page';
	scroll.append(page);
	shell.append(portal, scroll);
	document.getElementById('root')?.append(shell);
	const root = createRoot(page);
	const portalElements = {
		formattingToolbar: portal,
		linkToolbar: portal,
		slashMenu: portal,
		emojiPicker: portal,
		sideMenu: portal,
		filePanel: portal,
		tableHandles: portal,
		comments: portal,
	};
	// The toolbar of a selection and the side menu are BaseHalf's own controllers
	// in editor.tsx; they join the page when noteToolbars.tsx holds them. A part
	// about the menu of blocks has BaseHalf's own menu, and the others the editor's.
	const render = (editable: boolean) => root.render(createElement(NoteView, {
		editor,
		editable,
		sideMenu: false,
		formattingToolbar: false,
		linkToolbar: true,
		slashMenu: !blockMenu,
		filePanel: true,
		tableHandles: true,
		emojiPicker: !blockMenu,
		comments: true,
		portalElements,
	}, blockMenu ? [
		createElement(BaseHalfNoteBlockMenu, { key: 'menu', line: addedLine, portalElement: portal }),
		createElement(BaseHalfFileLinkMenu, { key: 'links', searchFiles: searchTestFiles, portalElement: portal }),
	] : undefined));

	let mountedAgain = false;
	/**
	 * The blocks of the note: without the empty title line that Rich adds above
	 * a note that does not begin with a heading, which the file does not hold
	 * (note title). Part t tests the title line itself.
	 */
	const ownBlocks = () => {
		const blocks = editor.document;
		const first = blocks[0] as { readonly id: string; readonly type: string; readonly props: { readonly isToggleable?: boolean }; readonly content?: unknown } | undefined;
		const addedTitleLine = first?.type === 'heading' && !first.props.isToggleable && Array.isArray(first.content) && first.content.length === 0 && !note.byId.has(first.id);
		return addedTitleLine ? blocks.slice(1) : blocks;
	};
	const test: INoteFormatsTest = {
		mode,
		editor,
		fragment,
		history,
		addedLine,
		api,
		get mountedAgain() {
			return mountedAgain;
		},
		load: async content => {
			// As applyContent in editor.tsx loads a note into an editor that is ready.
			const { frontmatter, body } = splitBaseHalfMarkdownFrontmatter(content);
			const { blocks, byId, note: projected } = await buildBaseHalfMarkdownLoadProjection(api, body, content);
			const view = editor.prosemirrorView;
			openNow.reading = true;
			try {
				view.dispatch(view.state.tr.setSelection(TextSelection.atStart(view.state.doc)));
				history.discardSelectionForNextSharedTransaction();
				baseHalfNoteToggleState.initiallyOpen = projected.open;
				baseHalfNoteToggleState.folds.clear();
				editor.replaceBlocks(editor.document, blocks as Parameters<typeof editor.replaceBlocks>[1]);
			} finally {
				openNow.reading = false;
			}
			(history.ensure() ?? history.current)?.clear();
			note.frontmatter = frontmatter;
			note.byId = byId;
			note.note = projected;
			// A note without text starts at its title line, and a note of only a title at its end (note title).
			const opening = mode !== 'basehalf' ? undefined : !body.trim() ? baseHalfNoteTitleLineStart(view.state.doc) : baseHalfNoteTitleOnlyEnd(view.state.doc);
			if (opening) {
				view.dispatch(view.state.tr.setSelection(opening));
			}
		},
		// As serializeAndRequestSave in editor.tsx: the body from the blocks, under the note's front matter.
		save: async () => joinBaseHalfMarkdownRichFrontmatter(note.frontmatter, await spliceBaseHalfMarkdownSave(api, editor.document, '', note.byId, note.note)),
		command: command => {
			// As executeEditorCommand in editor.tsx.
			history.ensure();
			editor.focus();
			return command === 'undo' ? history.undo() : history.redo();
		},
		document: () => ownBlocks(),
		blocks: () => shortBlocks(ownBlocks()),
		caret: (target, edge = 'end') => {
			if (typeof target === 'number') {
				editor.setTextCursorPosition(ownBlocks()[target], edge);
			} else {
				const view = editor.prosemirrorView;
				let at: number | undefined;
				view.state.doc.descendants((node, position) => {
					const offset = at === undefined && node.isText ? (node.text ?? '').indexOf(target) : -1;
					if (offset >= 0) {
						at = position + offset + (edge === 'end' ? target.length : 0);
					}
					return at === undefined;
				});
				if (at === undefined) {
					throw new Error(`The note has no text "${target}".`);
				}
				view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, at)));
			}
			editor.focus();
		},
		keyboard: {
			type: text => input({ device: 'keyboard', method: 'type', args: [text] }),
			insertText: text => input({ device: 'keyboard', method: 'insertText', args: [text] }),
			press: key => input({ device: 'keyboard', method: 'press', args: [key] }),
			down: key => input({ device: 'keyboard', method: 'down', args: [key] }),
			up: key => input({ device: 'keyboard', method: 'up', args: [key] }),
		},
		mouse: {
			click: (x, y) => input({ device: 'mouse', method: 'click', args: [x, y] }),
			move: (x, y, steps = 1) => input({ device: 'mouse', method: 'move', args: [x, y, { steps }] }),
			down: () => input({ device: 'mouse', method: 'down', args: [] }),
			up: () => input({ device: 'mouse', method: 'up', args: [] }),
		},
		frames: async (count = 2) => {
			for (let frame = 0; frame < count; frame++) {
				await nextFrame();
			}
		},
		check: (name, actual, expected) => {
			result.checks.push({ name, actual, expected });
		},
		log: (name, value) => {
			result.logs.push({ name, value });
		},
	};
	const dispose = () => {
		offCopy?.();
		offChange();
		addedLine.dispose();
		root.unmount();
		ydoc.destroy();
		shell.remove();
	};

	try {
		render(false);
		await until('the editor is in the page', () => mountedView(editor) !== undefined);
		const first = mountedView(editor);
		await test.load('');
		shell.classList.add('ready');
		render(true);
		await until('the editor is in the page again, editable', () => {
			const view = mountedView(editor);
			return view !== undefined && view !== first && editor.isEditable;
		});
		mountedAgain = true;
		return { test, dispose };
	} catch (error) {
		dispose();
		throw error;
	}
}

/**
 * Part 0, the test bed itself: the editor is mounted as Card Detail mounts it,
 * with collaboration and Rich's undo; text typed with real keys is one step
 * of undo; a load is no step of undo (exact undo, rule 80 of note formats);
 * and the editor's blocks are those of the note's own schema.
 */
async function testBed(t: INoteFormatsTest): Promise<void> {
	const view = t.editor.prosemirrorView;
	const sync = ySyncPluginKey.getState(view.state) as { type?: unknown; binding?: { prosemirrorView?: unknown } } | undefined;
	const undoPlugin = yUndoPluginKey.getState(view.state) as { undoManager?: UndoManager } | undefined;
	const steps = () => ({ undo: t.history.current?.undoStack.length, redo: t.history.current?.redoStack.length });
	const shared = (text: string) => t.fragment.toString().includes(text);
	t.check('the editor is mounted again, editable, after the first load, with collaboration and Rich\'s undo', {
		mountedAgain: t.mountedAgain,
		editable: t.editor.isEditable,
		syncsTheSharedDocument: sync?.type === t.fragment,
		bindsThisView: sync?.binding?.prosemirrorView === view,
		undoPluginHoldsRichsManager: undoPlugin?.undoManager !== undefined && undoPlugin.undoManager === t.history.current,
		undoTracksTheSharedDocument: t.history.current?.scope.includes(t.fragment),
		steps: steps(),
		blocks: t.blocks(),
	}, {
		mountedAgain: true,
		editable: true,
		syncsTheSharedDocument: true,
		bindsThisView: true,
		undoPluginHoldsRichsManager: true,
		undoTracksTheSharedDocument: true,
		steps: { undo: 0, redo: 0 },
		blocks: [{ type: 'paragraph', text: '' }],
	});

	const empty = await t.save();
	t.caret(0);
	const focused = document.activeElement === t.editor.domElement;
	await t.keyboard.type('abc');
	await t.frames();
	t.check('abc typed with real keys is in the editor and the shared document, as one step of undo', {
		focused,
		blocks: t.blocks(),
		shared: shared('abc'),
		steps: steps(),
		saved: await t.save() !== empty,
	}, {
		focused: true,
		blocks: [{ type: 'paragraph', text: 'abc' }],
		shared: true,
		steps: { undo: 1, redo: 0 },
		saved: true,
	});

	const undone = t.command('undo');
	await t.frames();
	t.check('one undo leaves the note empty', {
		undone,
		blocks: t.blocks(),
		shared: shared('abc'),
		steps: steps(),
		saved: await t.save() === empty,
	}, {
		undone: true,
		blocks: [{ type: 'paragraph', text: '' }],
		shared: false,
		steps: { undo: 0, redo: 1 },
		saved: true,
	});

	const redone = t.command('redo');
	await t.frames();
	t.check('redo brings abc back', { redone, blocks: t.blocks(), steps: steps() }, {
		redone: true,
		blocks: [{ type: 'paragraph', text: 'abc' }],
		steps: { undo: 1, redo: 0 },
	});

	const note = '# Title\n\nFirst paragraph.\n';
	await t.load(note);
	await t.frames();
	const loaded = t.blocks();
	t.check('a load replaces the blocks, is no step of undo, and saves the file as it was', {
		blocks: loaded,
		steps: steps(),
		saved: await t.save(),
	}, {
		blocks: [{ type: 'heading', text: 'Title' }, { type: 'paragraph', text: 'First paragraph.' }],
		steps: { undo: 0, redo: 0 },
		saved: note,
	});

	t.caret('First paragraph.');
	await t.keyboard.type('xyz');
	await t.frames();
	const edited = await t.save();
	const undoneEdit = t.command('undo');
	await t.frames();
	const afterEditUndone = { blocks: t.blocks(), saved: await t.save() };
	const undoneLoad = t.command('undo');
	await t.frames();
	t.check('undo takes back a typed edit and stops at the load', {
		edited,
		undoneEdit,
		afterEditUndone,
		undoneLoad,
		afterLoadUndo: { blocks: t.blocks(), saved: await t.save() },
	}, {
		edited: '# Title\n\nFirst paragraph.xyz\n',
		undoneEdit: true,
		afterEditUndone: { blocks: loaded, saved: note },
		undoneLoad: false,
		afterLoadUndo: { blocks: loaded, saved: note },
	});

	// The editor is built from the note's own schema (noteSchema.ts): Markdown
	// that Rich cannot edit is a fixed block, drawn as the card draws it, with
	// a relative picture read from the note's folder (renderedNote).
	const fixedNote = '# Fixed\n\n<div><img src="pic.png" alt="pic"> Kept as written</div>\n\nAfter.\n';
	await t.load(fixedNote);
	await t.frames();
	const fixed = t.editor.domElement?.querySelector('[data-basehalf-raw-passthrough=""]');
	t.check('Markdown Rich cannot edit is a fixed block of the note\'s schema, drawn as on the card, and saved as it was', {
		blocks: t.blocks(),
		drawn: fixed?.querySelector('.basehalf-raw-passthrough-rendered')?.textContent?.trim(),
		picture: fixed?.querySelector('.basehalf-raw-passthrough-rendered img')?.getAttribute('src'),
		editInSource: fixed?.querySelector('button.basehalf-raw-passthrough-edit')?.textContent,
		saved: await t.save(),
	}, {
		blocks: [{ type: 'heading', text: 'Fixed' }, { type: BASEHALF_RAW_PASSTHROUGH_BLOCK }, { type: 'paragraph', text: 'After.' }],
		drawn: 'Kept as written',
		picture: new URL('pic.png', NOTE_FOLDER).toString(),
		editInSource: 'Edit in source',
		saved: fixedNote,
	});
}

/**
 * Part e, keys (note formats, rules 45, 61, 63, 70, and 71), with real key
 * presses: Tab and Shift-Tab nest only where a block may hold another and
 * keep the keyboard in the note; Tab moves through a table and adds a row at
 * its end; Enter in a toggle's title keeps its blocks; Mod-Enter folds a
 * toggle, checks a check item, and opens a link (rule 54); letters typed
 * after Command-→ at a line before a fixed block go into that line; and a
 * key that arrives on a busy page acts at the caret the page shows.
 */
async function keys(t: INoteFormatsTest): Promise<void> {
	const focused = () => document.activeElement === t.editor.domElement;
	await t.load('First paragraph.\n\nSecond paragraph.\n\n- one\n- two\n');
	await t.frames();
	t.caret('Second paragraph.');
	await t.keyboard.press('Tab');
	await t.frames();
	const paragraphTab = { saved: await t.save(), focused: focused() };
	t.caret('two');
	await t.keyboard.press('Tab');
	await t.frames();
	const bulletTab = await t.save();
	await t.keyboard.press('Shift+Tab');
	await t.frames();
	t.caret('First paragraph.');
	await t.keyboard.press('Shift+Tab');
	await t.frames();
	t.check('Tab nests a block only under one that may hold it, Shift-Tab takes it out, and the keyboard stays in the note', {
		paragraphTab,
		bulletTab,
		afterShiftTab: await t.save(),
		focusedAtTheTop: focused(),
	}, {
		paragraphTab: { saved: 'First paragraph.\n\nSecond paragraph.\n\n- one\n- two\n', focused: true },
		bulletTab: 'First paragraph.\n\nSecond paragraph.\n\n- one\n  - two\n',
		afterShiftTab: 'First paragraph.\n\nSecond paragraph.\n\n- one\n- two\n',
		focusedAtTheTop: true,
	});

	await t.load('| A   | B   |\n| --- | --- |\n| a   | b   |\n');
	await t.frames();
	t.caret('b');
	await t.keyboard.press('Tab');
	await t.keyboard.type('c');
	await t.frames();
	t.check('Tab in the last cell of a table adds a row and moves into it', { blocks: t.blocks().map(block => block.type), saved: await t.save() }, {
		blocks: ['table'],
		saved: '| A   | B   |\n| --- | --- |\n| a   | b   |\n| c   |     |\n',
	});

	const toggles = '<details open>\n<summary>Open</summary>\n\ninside\n\n</details>\n\n<details>\n<summary>Closed</summary>\n\nhidden\n\n</details>\n';
	await t.load(toggles);
	await t.frames();
	t.caret('Open');
	await t.keyboard.press('Enter');
	await t.keyboard.type('first');
	t.caret('Closed');
	await t.keyboard.press('Enter');
	await t.keyboard.type('after');
	await t.frames();
	t.check('Enter at the end of a toggle\'s title adds its first block when it is open, and a block after it when it is closed', t.blocks(), [
		{ type: 'toggleListItem', text: 'Open', children: [{ type: 'paragraph', text: 'first' }, { type: 'paragraph', text: 'inside' }] },
		{ type: 'toggleListItem', text: 'Closed', children: [{ type: 'paragraph', text: 'hidden' }] },
		{ type: 'toggleListItem', text: 'after' },
	]);

	await t.load(toggles);
	await t.frames();
	t.caret('Op');
	await t.keyboard.press('Enter');
	await t.frames();
	t.check('Enter inside a toggle\'s title cuts it in two, and its blocks stay with the first part', t.blocks().slice(0, 2), [
		{ type: 'toggleListItem', text: 'Op', children: [{ type: 'paragraph', text: 'inside' }] },
		{ type: 'toggleListItem', text: 'en' },
	]);

	await t.load('<details>\n<summary>Fold me</summary>\n\ninside\n\n</details>\n\n- [ ] a task\n');
	await t.frames();
	const shown = () => t.editor.domElement?.querySelector('.bn-toggle-wrapper')?.getAttribute('data-show-children');
	t.caret('Fold me');
	await t.keyboard.press('Meta+Enter');
	await t.frames();
	const opened = shown();
	await t.keyboard.press('Meta+Enter');
	await t.frames();
	const closed = shown();
	t.caret('a task');
	await t.keyboard.press('Meta+Enter');
	await t.frames();
	t.check('Mod-Enter opens and closes a toggle, writing nothing, and checks a check item', { opened, closed, saved: await t.save() }, {
		opened: 'true',
		closed: 'false',
		saved: '<details>\n<summary>Fold me</summary>\n\ninside\n\n</details>\n\n- [x] a task\n',
	});

	const linked = 'See [a link](my%20file.md) and [another](#setup) here.\n';
	await t.load(linked);
	await t.frames();
	openedLinks.length = 0;
	t.caret('a li');
	await t.keyboard.press('Meta+Enter');
	t.caret('another');
	await t.keyboard.press('Meta+Enter');
	t.caret('here');
	await t.keyboard.press('Meta+Enter');
	await t.frames();
	t.check('Mod-Enter opens the link that holds the caret, at its address as stored, and does nothing elsewhere', { opened: [...openedLinks], saved: await t.save() }, {
		opened: ['my%20file.md', '#setup'],
		saved: linked,
	});

	await t.load('Line before.\n\n<div>fixed</div>\n\nLine after.\n');
	await t.frames();
	t.caret('Line before.');
	await t.keyboard.press('Meta+ArrowRight');
	await t.keyboard.type('xy');
	t.caret('Line after.', 'start');
	await t.keyboard.press('Meta+ArrowLeft');
	await t.keyboard.type('z');
	await t.frames();
	t.check('letters typed after Command-→ at a line before a fixed block, and after Command-← at one after it, go into that line', await t.save(), 'Line before.xy\n\n<div>fixed</div>\n\nzLine after.\n');

	// A busy page can give the editor a key before it tells the editor that a
	// click moved the caret: the key acts at the caret the page shows.
	await t.load('Line before.\n\n<div>fixed</div>\n\nLine after.\n');
	await t.frames();
	t.caret('Line after.');
	await t.frames();
	const shownText = (text: string): Text => {
		const walker = document.createTreeWalker(t.editor.domElement ?? document.body, NodeFilter.SHOW_TEXT);
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			if (node.textContent?.includes(text)) {
				return node as Text;
			}
		}
		throw new Error(`The note shows no text "${text}".`);
	};
	const before = shownText('Line before.');
	document.getSelection()?.collapse(before, before.length);
	const pressed = t.keyboard.press('ArrowRight');
	const busyUntil = performance.now() + 300;
	while (performance.now() < busyUntil) {
		// The page is busy while the key arrives.
	}
	await pressed;
	await t.keyboard.type('c');
	await t.frames();
	t.check('a key that arrives before the page reports a moved caret acts at the moved caret', await t.save(), 'Line before.\n\n<div>fixed</div>\n\nc\n\nLine after.\n');

	const toggle = '<details open>\n<summary>Title</summary>\n\nfirst\n\nsecond\n\n</details>\n';
	await t.load(toggle);
	await t.frames();
	t.caret('first', 'start');
	await t.keyboard.press('Backspace');
	await t.frames();
	const joinedToTitle = t.blocks();
	await t.load(toggle);
	await t.frames();
	t.caret('Title');
	await t.keyboard.press('Enter');
	await t.keyboard.press('Backspace');
	await t.keyboard.type('!');
	await t.frames();
	const emptyDeleted = t.blocks();
	await t.load('- item\n\n  first\n\n  second\n\n  third\n');
	await t.frames();
	t.caret('second', 'start');
	await t.keyboard.press('Backspace');
	await t.frames();
	t.check('Backspace at the start of a block inside another joins it to the line above, deletes it when empty, and leaves the blocks after it where they are', {
		joinedToTitle,
		emptyDeleted,
		joinedToSibling: t.blocks(),
	}, {
		joinedToTitle: [{ type: 'toggleListItem', text: 'Titlefirst', children: [{ type: 'paragraph', text: 'second' }] }],
		emptyDeleted: [{ type: 'toggleListItem', text: 'Title!', children: [{ type: 'paragraph', text: 'first' }, { type: 'paragraph', text: 'second' }] }],
		joinedToSibling: [{ type: 'bulletListItem', text: 'item', children: [{ type: 'paragraph', text: 'firstsecond' }, { type: 'paragraph', text: 'third' }] }],
	});
}

/** Pastes `data`, by type, as Command-V does: the editor's paste handler reads the clipboard's data. */
async function paste(t: INoteFormatsTest, data: Readonly<Record<string, string>>): Promise<void> {
	const transfer = new DataTransfer();
	for (const [type, value] of Object.entries(data)) {
		transfer.setData(type, value);
	}
	t.editor.domElement?.dispatchEvent(new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true }));
	// A paste of Markdown reads it before it pastes.
	await t.frames(3);
}

/**
 * Part d, paste (note formats, rules 72 to 74): what Command-V brings, from
 * another application, as Markdown, or from a code editor, comes in as what
 * the note can store, the same as the note's file would show it.
 */
async function pastes(t: INoteFormatsTest): Promise<void> {
	const into = async (data: Readonly<Record<string, string>>): Promise<{ readonly saved: string; readonly blocks: readonly string[] }> => {
		await t.load('Start.\n');
		await t.frames();
		t.caret('Start.');
		await t.keyboard.press('Enter');
		await paste(t, data);
		return { saved: await t.save(), blocks: t.blocks().map(block => block.type) };
	};
	t.check('HTML from another application keeps underline but over a whole link and palette colors, drops other colors, alignment, and a picture\'s width, and makes a picture in a line a block of its own', {
		formats: (await into({
			'text/html': '<p style="text-align:center;background-color:yellow"><u>under</u>, <a href="https://example.com/a"><u>a whole link</u></a>, <span style="color: rgb(232, 112, 107)">red</span>, and <span style="color:#123456">other</span>.</p>',
			'text/plain': 'under, a whole link, red, and other.',
		})).saved,
		picture: (await into({ 'text/html': '<img src="https://example.com/pic.png" width="200">', 'text/plain': '' })).saved,
		pictureInALine: (await into({
			'text/html': '<p><a href="https://example.com/"><u>linked</u></a> and a picture <img src="https://example.com/pic.png" width="200"> in a line.</p>',
			'text/plain': 'linked and a picture in a line.',
		})).saved,
	}, {
		formats: 'Start.\n\n<u>under</u>, [a whole link](https://example.com/a), <span style="color:#e8706b;">red</span>, and other.\n',
		picture: 'Start.\n\n![](https://example.com/pic.png)\n',
		pictureInALine: 'Start.\n\n[linked](https://example.com/) and a picture\n\n![](https://example.com/pic.png)\n\nin a line.\n',
	});
	t.check('a pasted toggle is stored closed, and a pasted table has one header row and no merged cells', {
		toggle: (await into({ 'text/html': '<details open><summary>Title</summary><p>child</p></details>', 'text/plain': 'Title child' })).saved,
		table: (await into({
			'text/html': '<table><tr><td colspan="2" style="background-color:red">wide</td></tr><tr><td>x</td><td>y</td></tr></table>',
			'text/plain': 'wide x y',
		})).saved,
	}, {
		toggle: 'Start.\n\n<details>\n<summary>Title</summary>\n\nchild\n\n</details>\n',
		table: 'Start.\n\n|      |     |\n| ---- | --- |\n| wide |     |\n| x    | y   |\n',
	});
	t.check('pasted Markdown is read as the note\'s file is: what Rich cannot edit is a fixed block, and a paragraph that is one link to a file a file block', {
		markdown: await into({ 'text/plain': '# Heading\n\n<div>raw</div>\n\n- one\n- two\n' }),
		fileLink: (await into({ 'text/plain': '[handout.pdf](handout.pdf) and [a link](https://example.com/b)\n\n[handout.pdf](handout.pdf)\n' })).blocks,
		plain: (await into({ 'text/plain': 'plain * words' })).saved,
	}, {
		markdown: { saved: 'Start.\n\n# Heading\n\n<div>raw</div>\n\n- one\n- two\n', blocks: ['paragraph', 'heading', 'rawPassthrough', 'bulletListItem', 'bulletListItem'] },
		fileLink: ['paragraph', 'paragraph', 'file'],
		plain: 'Start.\n\nplain * words\n',
	});
	const typescript = { 'vscode-editor-data': JSON.stringify({ mode: 'typescript' }), 'text/plain': 'const a = 1;' };
	const fromSource = {
		markdown: (await into({ 'vscode-editor-data': JSON.stringify({ mode: 'markdown' }), 'text/plain': '- a\n- b' })).saved,
		code: (await into(typescript)).saved,
	};
	await t.load('abcdef\n');
	await t.frames();
	t.caret('abc');
	await paste(t, typescript);
	t.check('Markdown copied from a code editor is read as Markdown, and code of another language is one block of code, also in the middle of a line', {
		...fromSource,
		midLine: await t.save(),
	}, {
		markdown: 'Start.\n\n- a\n- b\n',
		code: 'Start.\n\n```typescript\nconst a = 1;\n```\n',
		midLine: 'abc\n\n```typescript\nconst a = 1;\n```\n\ndef\n',
	});

	// A fixed block copied within Rich: the editor's own HTML of it.
	await t.load('Start.\n\n<div>raw</div>\n');
	await t.frames();
	const fixedHtml = t.editor.blocksToFullHTML([t.document()[1]]);
	await t.load('Start.\n');
	await t.frames();
	t.caret('Start.');
	await t.keyboard.press('Enter');
	await paste(t, { 'blocknote/html': fixedHtml, 'text/html': fixedHtml, 'text/plain': '<div>raw</div>' });
	t.check('a fixed block copied within Rich is pasted as a fixed block of its text', { saved: await t.save(), blocks: t.blocks().map(block => block.type) }, {
		saved: 'Start.\n\n<div>raw</div>\n',
		blocks: ['paragraph', 'rawPassthrough'],
	});
}

/** Selects from the start of the first text `from` to the end of the first text `to` after it, and gives the editor the keyboard. */
function selectBetween(t: INoteFormatsTest, from: string, to: string): void {
	const view = t.editor.prosemirrorView;
	let start: number | undefined;
	let end: number | undefined;
	view.state.doc.descendants((node, position) => {
		if (node.isText && node.text) {
			if (start === undefined && node.text.includes(from)) {
				start = position + node.text.indexOf(from);
			}
			if (start !== undefined && end === undefined && node.text.includes(to) && position + node.text.indexOf(to) >= start) {
				end = position + node.text.indexOf(to) + to.length;
			}
		}
		return end === undefined;
	});
	if (start === undefined || end === undefined) {
		throw new Error(`The note has no text from "${from}" to "${to}".`);
	}
	view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, start, end)));
	t.editor.focus();
}

/** Copies or cuts the selection as Command-C or Command-X does, and gives what the clipboard holds. */
async function copy(t: INoteFormatsTest, kind: 'copy' | 'cut' = 'copy'): Promise<{ readonly text: string; readonly html: string }> {
	const transfer = new DataTransfer();
	t.editor.domElement?.dispatchEvent(new ClipboardEvent(kind, { clipboardData: transfer, bubbles: true, cancelable: true }));
	await t.frames();
	return { text: transfer.getData('text/plain'), html: transfer.getData('text/html') };
}

/**
 * Part f, copy (note formats, rules 75 to 77): what Command-C and Command-X
 * put on the clipboard as text is the Markdown the note stores for the
 * selection, with toggles closed and fixed blocks as their text, and the
 * HTML for another application has the palette's values; code is copied as
 * its code, and a cut is a step of undo of its own.
 */
async function copies(t: INoteFormatsTest): Promise<void> {
	await t.load('Some **bold**, <u>under</u>, and <span style="color:#e8706b;">red</span> text.\n');
	await t.frames();
	selectBetween(t, 'Some', 'text.');
	const inline = await copy(t);
	t.check('a copy within one block puts its text with its formats as the note stores them, and its HTML with the palette\'s values', {
		text: inline.text,
		red: /<span [^>]*style="color:#e8706b;"[^>]*>red<\/span>/.test(inline.html),
	}, { text: 'Some **bold**, <u>under</u>, and <span style="color:#e8706b;">red</span> text.', red: true });

	await t.load('<details open>\n<summary>Title</summary>\n\nchild\n\n</details>\n\n<div>raw</div>\n\n- one\n- two\n');
	await t.frames();
	selectBetween(t, 'Title', 'two');
	const blocks = await copy(t);
	await t.load('```js\nconst x = 1;\n```\n');
	await t.frames();
	selectBetween(t, 'const', '1;');
	const code = await copy(t);
	t.check('a copy of blocks puts the Markdown the note stores for them, a toggle closed and a fixed block as its text; a copy in code puts its code', {
		blocks: blocks.text,
		code: code.text,
	}, {
		blocks: '<details>\n<summary>Title</summary>\n\nchild\n\n</details>\n\n<div>raw</div>\n\n- one\n- two',
		code: 'const x = 1;',
	});

	await t.load('First line.\n\nSecond line.\n');
	await t.frames();
	t.caret('Second line.');
	await t.keyboard.type(' more');
	selectBetween(t, 'First', 'line.');
	const cut = await copy(t, 'cut');
	const afterCut = await t.save();
	t.command('undo');
	await t.frames();
	t.check('a cut puts the same text, deletes what it took, and is a step of undo of its own', { text: cut.text, afterCut, undone: await t.save() }, {
		text: 'First line.',
		afterCut: 'Second line. more\n',
		undone: 'First line.\n\nSecond line. more\n',
	});
}

/**
 * Part h, files added from the slash menu (note formats, rule 49): a
 * placeholder that is no part of the note shows the file while it is
 * copied, then the block takes the place of the empty block the menu was
 * in, in one step of undo; a file kept for the note is its block whatever
 * its name; a file that cannot be copied adds nothing and says why.
 */
async function media(t: INoteFormatsTest): Promise<void> {
	const placeholder = () => t.editor.domElement?.querySelector('.basehalf-note-media-placeholder')?.textContent ?? null;
	await t.load('Start.\n');
	await t.frames();
	t.caret('Start.');
	await t.keyboard.press('Enter');
	await t.keyboard.type('typed');
	await t.keyboard.press('Enter');
	const adding = addBaseHalfNoteFile(t.editor, new File(['x'], 'slow clip.mp4', { type: 'video/mp4' }));
	await t.frames();
	const whileCopied = { placeholder: placeholder(), saved: await t.save() };
	await adding;
	await t.frames();
	const added = { placeholder: placeholder(), blocks: t.blocks().map(block => block.type) };
	await t.keyboard.type('after');
	await t.frames();
	const typedBelow = await t.save();
	t.command('undo');
	t.command('undo');
	await t.frames();
	t.check('a file added from the slash menu shows a placeholder while it is copied, then is one block where the menu was, the caret in the line below it, in one step of undo', {
		whileCopied,
		added,
		typedBelow,
		undone: await t.save(),
	}, {
		whileCopied: { placeholder: 'Adding slow clip.mp4…', saved: 'Start.\n\ntyped\n' },
		added: { placeholder: null, blocks: ['paragraph', 'paragraph', 'video', 'paragraph'] },
		typedBelow: `Start.\n\ntyped\n\n<video src="${NOTE_STORE}/slow%20clip.mp4" controls></video>\n\nafter\n`,
		undone: 'Start.\n\ntyped\n',
	});

	await t.load('Start.\n');
	await t.frames();
	t.caret('Start.');
	await addBaseHalfNoteFile(t.editor, new File(['# x'], 'notes.md', { type: 'text/markdown' }));
	await addBaseHalfNoteFile(t.editor, new File(['x'], 'handout.pdf', { type: 'application/pdf' }));
	await addBaseHalfNoteFile(t.editor, new File(['x'], 'image.png', { type: 'image/png' }));
	await t.frames();
	const files = { saved: await t.save(), blocks: t.blocks().map(block => block.type) };
	await addBaseHalfNoteFile(t.editor, new File(['x'], 'fail.png', { type: 'image/png' }));
	await t.frames();
	const kept = `Start.\n\n[notes.md](${NOTE_STORE}/notes.md)\n\n[handout.pdf](${NOTE_STORE}/handout.pdf)\n\n![untitled 2026-11-03 15.30.12.png](${NOTE_STORE}/untitled%202026-11-03%2015.30.12.png)\n`;
	t.check('a file kept for the note is its block whatever its name, named as it was stored, one after the other, and a file that cannot be copied adds nothing and says why', {
		files,
		failed: { placeholder: placeholder(), saved: await t.save() },
	}, {
		files: { saved: kept, blocks: ['paragraph', 'file', 'file', 'image', 'paragraph'] },
		failed: { placeholder: 'Could not add fail.png: the disk is full.', saved: kept },
	});
}

/** Pastes or drops `files` beside `data`, as the page gives them: the files are listed among the clipboard's types. */
function transferOf(files: readonly File[], data: Readonly<Record<string, string>> = {}): DataTransfer {
	const transfer = new DataTransfer();
	for (const [type, value] of Object.entries(data)) {
		transfer.setData(type, value);
	}
	for (const file of files) {
		transfer.items.add(file);
	}
	return transfer;
}

/**
 * Items that come with their paths (D111, rules 12, 14 to 17): the host is
 * asked for the clipboard's items before a paste is read, and for the items
 * dragged from Files before a drop; each item goes in as its block, a note or
 * a folder as a line with its link, all in one step of undo, and what failed
 * says why. A clipboard of text the host has no items for pastes as before,
 * and a paste of what an editor or a page copied asks nothing.
 */
async function noteItems(t: INoteFormatsTest): Promise<void> {
	const answer: IBaseHalfNoteItems = {
		items: [
			{ kind: 'file', url: '../docs/pic.png', name: 'pic.png' },
			{ kind: 'link', url: '../docs/other.md', name: 'other.md' },
			{ kind: 'file', url: `${NOTE_STORE}/report%20v2.pdf`, name: 'report v2.pdf' },
		],
		failures: [{ name: 'missing.png', message: 'Could not add missing.png: it could not be saved.' }],
	};
	const placeholder = () => t.editor.domElement?.querySelector<HTMLElement>('.basehalf-note-media-placeholder');
	const paste = async (data: Readonly<Record<string, string>>, next: IBaseHalfNoteItems | undefined, delay = 0) => {
		await t.load('Start.\n');
		await t.frames();
		t.caret('Start.');
		await t.keyboard.press('Enter');
		itemRequests.length = 0;
		itemsAnswer.next = next;
		itemsAnswer.delay = delay;
		t.editor.domElement?.dispatchEvent(new ClipboardEvent('paste', { clipboardData: transferOf([], data), bubbles: true, cancelable: true }));
	};
	await paste({ 'text/plain': '/elsewhere/report v2.pdf' }, answer, 300);
	await new Promise(resolve => setTimeout(resolve, 250));
	const adding = { shown: !!placeholder() && !placeholder()?.hidden, text: placeholder()?.textContent ?? null };
	await until('the items are in', () => t.blocks().length > 2);
	await t.frames(3);
	const failed = placeholder()?.textContent ?? null;
	const pastedItems = { requests: [...itemRequests], adding, failed, saved: await t.save() };
	t.command('undo');
	await t.frames(3);
	const undone = await t.save();
	await until('the failure is gone', () => !placeholder(), 5000);

	await paste({ 'text/plain': 'plain words' }, undefined);
	await until('the text is in', () => t.blocks().some(block => block.text === 'plain words'));
	await t.frames(3);
	const text = { requests: [...itemRequests], placeholder: !!placeholder(), saved: await t.save() };
	await paste({ 'text/html': '<p>From a <b>page</b></p>', 'text/plain': 'From a page' }, answer);
	await until('the page\'s text is in', () => t.blocks().some(block => block.text === 'From a page'));
	await t.frames(3);
	const page = { requests: [...itemRequests], saved: await t.save() };

	await t.load('Start.\n\nSecond.\n');
	await t.frames();
	const second = [...t.editor.domElement?.querySelectorAll<HTMLElement>('.bn-inline-content') ?? []].find(element => element.textContent === 'Second.');
	const box = second?.getBoundingClientRect();
	itemRequests.length = 0;
	itemsAnswer.next = { items: [{ kind: 'file', url: '../docs/pic.png', name: 'pic.png' }, { kind: 'link', url: '../docs/media', name: 'media' }], failures: [] };
	itemsAnswer.delay = 0;
	// What Files puts into a drag of its items: their addresses, their paths, and the paths as text.
	t.editor.domElement?.querySelector('.bn-inline-content')?.dispatchEvent(new DragEvent('drop', {
		dataTransfer: transferOf([], { ResourceURLs: JSON.stringify(['file:///workspace/docs/pic.png', 'file:///workspace/docs/media']), CodeFiles: JSON.stringify(['/workspace/docs/pic.png', '/workspace/docs/media']), 'text/plain': '~/workspace/docs/pic.png\n~/workspace/docs/media' }),
		clientX: (box?.left ?? 0) + 2, clientY: (box?.top ?? 0) + (box?.height ?? 0) / 2, bubbles: true, cancelable: true,
	}));
	await until('the dropped items are in', () => t.blocks().length > 3);
	await t.frames(3);
	const dropped = { requests: [...itemRequests], saved: await t.save() };
	itemsAnswer.next = undefined;

	// Blocks copied in a note at the workspace's root, pasted into a note in notes/ (rule 35).
	noteNow.resource = 'file:///workspace/top.md';
	await t.load('![a](.bh/attachments/aaaaaaaaaa/a%20b.png)\n\nSee [other](other.md) and [here](#heading).\n');
	await t.frames();
	t.editor.prosemirrorView.dispatch(t.editor.prosemirrorView.state.tr.setSelection(new AllSelection(t.editor.prosemirrorView.state.doc)));
	itemRequests.length = 0;
	const copied = new DataTransfer();
	t.editor.domElement?.dispatchEvent(new ClipboardEvent('copy', { clipboardData: copied, bubbles: true, cancelable: true }));
	await t.frames();
	noteNow.resource = 'file:///workspace/notes/a.md';
	await t.load('Start.\n');
	await t.frames();
	t.caret('Start.');
	await t.keyboard.press('Enter');
	t.editor.domElement?.dispatchEvent(new ClipboardEvent('paste', { clipboardData: copied, bubbles: true, cancelable: true }));
	await until('the copied blocks are in', () => t.blocks().length > 2);
	await t.frames(3);
	const rebased = { source: copied.getData('basehalf/note'), requests: [...itemRequests], saved: await t.save() };

	t.check('the clipboard\'s items and the items dragged from Files go in as the host puts them in, in one step of undo; what failed says why; text and a page\'s copy paste as before; blocks from another note are read from its place', {
		rebased,
		pastedItems, undone, text, page, dropped,
	}, {
		pastedItems: {
			requests: [{ source: 'paste' }],
			adding: { shown: true, text: 'Adding…' },
			failed: 'Could not add missing.png: it could not be saved.',
			saved: `Start.\n\n![pic.png](../docs/pic.png)\n\n[other.md](../docs/other.md)\n\n[report v2.pdf](${NOTE_STORE}/report%20v2.pdf)\n`,
		},
		undone: 'Start.\n',
		text: { requests: [{ source: 'paste' }], placeholder: false, saved: 'Start.\n\nplain words\n' },
		page: { requests: [], saved: 'Start.\n\nFrom a **page**\n' },
		dropped: {
			requests: [{ source: 'drop', uris: ['file:///workspace/docs/pic.png', 'file:///workspace/docs/media'] }],
			saved: 'Start.\n\nSecond.\n\n![pic.png](../docs/pic.png)\n\n[media](../docs/media)\n',
		},
		rebased: {
			source: 'file:///workspace/top.md',
			requests: [{ source: 'rebase', uris: ['file:///workspace/.bh/attachments/aaaaaaaaaa/a%20b.png', 'file:///workspace/other.md'] }],
			saved: `Start.\n\n![a](${NOTE_STORE}/a%20b.png)\n\nSee [other](../other.md) and [here](#heading).\n`,
		},
	});

	// Markdown copied out of Source, as the code editor puts it on the clipboard with the note it names.
	const fromSource = async (note: string) => {
		await t.load('Start.\n');
		await t.frames();
		t.caret('Start.');
		await t.keyboard.press('Enter');
		itemRequests.length = 0;
		t.editor.domElement?.dispatchEvent(new ClipboardEvent('paste', {
			clipboardData: transferOf([], {
				'text/plain': '![a](.bh/attachments/aaaaaaaaaa/a%20b.png)\n\nSee [other](<other.md>) and [here](#heading).\n',
				'vscode-editor-data': JSON.stringify({ version: 1, isFromEmptySelection: false, multicursorText: null, mode: 'markdown' }),
				'basehalf/note': note,
			}),
			bubbles: true, cancelable: true,
		}));
		await until('the pasted Markdown is in', () => t.blocks().length > 2);
		await t.frames(3);
		return { requests: [...itemRequests], saved: await t.save() };
	};
	const markdown = { other: await fromSource('file:///workspace/top.md'), same: await fromSource(noteNow.resource) };

	// A copy of blocks that are all files gives the host their files; a cut, and a copy with text, do not.
	const copyOf = async (source: string, action: 'copy' | 'cut') => {
		await t.load(source);
		await t.frames();
		t.editor.prosemirrorView.dispatch(t.editor.prosemirrorView.state.tr.setSelection(new AllSelection(t.editor.prosemirrorView.state.doc)));
		copiedFiles.length = 0;
		const data = new DataTransfer();
		t.editor.domElement?.dispatchEvent(new ClipboardEvent(action, { clipboardData: data, bubbles: true, cancelable: true }));
		await new Promise(resolve => setTimeout(resolve, 20));
		// The copy's HTML holds the mark by which the window knows the copy on the clipboard.
		return copiedFiles.map(({ files, text, mark }) => ({ files, sameText: text === data.getData('text/plain'), marked: data.getData('text/html').endsWith(`<!--${mark}-->`) }));
	};
	const files = `![a b](${NOTE_STORE}/a%20b.png)\n\n<video src="${NOTE_STORE}/clip.mp4" controls></video>\n\n[report.pdf](../docs/report.pdf)\n`;
	const copies = { files: await copyOf(files, 'copy'), cut: await copyOf(files, 'cut'), withText: await copyOf(`Words.\n\n${files}`, 'copy') };

	t.check('Markdown pasted from another note\'s Source is read from its place as blocks are; a copy of files alone gives the host the files, a cut and a copy with text do not (files in notes, rule 35)', { markdown, copies }, {
		markdown: {
			other: {
				requests: [{ source: 'rebase', uris: ['file:///workspace/.bh/attachments/aaaaaaaaaa/a%20b.png', 'file:///workspace/other.md'] }],
				saved: `Start.\n\n![a](${NOTE_STORE}/a%20b.png)\n\nSee [other](../other.md) and [here](#heading).\n`,
			},
			same: {
				requests: [],
				saved: 'Start.\n\n![a](.bh/attachments/aaaaaaaaaa/a%20b.png)\n\nSee [other](other.md) and [here](#heading).\n',
			},
		},
		copies: {
			files: [{ files: ['file:///workspace/.bh/attachments/7k3f9q2m1x/a%20b.png', 'file:///workspace/.bh/attachments/7k3f9q2m1x/clip.mp4', 'file:///workspace/docs/report.pdf'], sameText: true, marked: true }],
			cut: [],
			withText: [],
		},
	});
}

/**
 * Part q, files in notes (D111, rules 12 to 21): a pasted screenshot, the
 * picture a page copies, files dropped at a point, and a link into the note's
 * store read back as its block whatever its name; a paste that is text with a
 * picture stays the editor's paste of HTML.
 */
async function noteFiles(t: INoteFormatsTest): Promise<void> {
	const pasted = async (files: readonly File[], data: Readonly<Record<string, string>> = {}) => {
		await t.load('Start.\n');
		await t.frames();
		t.caret('Start.');
		await t.keyboard.press('Enter');
		uploads.length = 0;
		t.editor.domElement?.dispatchEvent(new ClipboardEvent('paste', { clipboardData: transferOf(files, data), bubbles: true, cancelable: true }));
		await until('the paste is in', () => !t.editor.domElement?.querySelector('.basehalf-note-media-placeholder'));
		await t.frames(3);
		return { uploads: [...uploads], saved: await t.save() };
	};
	const screenshot = new File(['png'], 'image.png', { type: 'image/png' });
	const picture = `![untitled 2026-11-03 15.30.12.png](${NOTE_STORE}/untitled%202026-11-03%2015.30.12.png)`;
	t.check('a pasted screenshot and the picture a page copies are kept in the note\'s folder, named by the time; a word processor\'s HTML stays HTML', {
		screenshot: await pasted([screenshot]),
		pageCopy: await pasted([screenshot], { 'text/html': '<meta charset="utf-8"><img src="https://example.com/cat.png" alt="cat">' }),
		document: await pasted([screenshot], { 'text/html': '<p>Text and <img src="https://example.com/cat.png"></p>', 'text/plain': 'Text and' }),
		files: await pasted([new File(['a'], 'a b.pdf', { type: 'application/pdf' }), new File(['b'], 'notes.md', { type: 'text/markdown' })]),
	}, {
		screenshot: { uploads: ['image.png'], saved: `Start.\n\n${picture}\n` },
		pageCopy: { uploads: ['image.png'], saved: `Start.\n\n${picture}\n` },
		document: { uploads: [], saved: 'Start.\n\nText and\n\n![](https://example.com/cat.png)\n' },
		files: { uploads: ['a b.pdf', 'notes.md'], saved: `Start.\n\n[a b.pdf](${NOTE_STORE}/a%20b.pdf)\n\n[notes.md](${NOTE_STORE}/notes.md)\n` },
	});

	await t.load('Start.\n\nSecond.\n\nThird.\n');
	await t.frames();
	const second = [...t.editor.domElement?.querySelectorAll<HTMLElement>('.bn-inline-content') ?? []].find(element => element.textContent === 'Second.');
	const box = second?.getBoundingClientRect();
	uploads.length = 0;
	const drop = (files: readonly File[]) => t.editor.domElement?.querySelector('.bn-inline-content')?.dispatchEvent(new DragEvent('drop', {
		dataTransfer: transferOf(files), clientX: (box?.left ?? 0) + 2, clientY: (box?.top ?? 0) + (box?.height ?? 0) / 2, bubbles: true, cancelable: true,
	}));
	drop([new File(['v'], 'clip.mp4', { type: 'video/mp4' }), new File(['s'], 'voice.m4a', { type: 'audio/mp4' })]);
	await until('the drop is in', () => uploads.length === 2 && !t.editor.domElement?.querySelector('.basehalf-note-media-placeholder'));
	await t.frames(3);
	const dropped = { uploads: [...uploads], saved: await t.save() };
	// A picture without a file in another kind than PNG or JPEG is kept as PNG (rule 13).
	uploads.length = 0;
	drop([new File([Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'), character => character.charCodeAt(0))], 'dot.gif', { type: 'image/gif' })]);
	await until('the picture is in', () => uploads.length === 1 && !t.editor.domElement?.querySelector('.basehalf-note-media-placeholder'));
	const asPng = [...uploads];
	t.command('undo');
	await t.frames(3);
	drop([new File(['x'], 'fail.mov', { type: 'video/quicktime' })]);
	await t.frames(3);
	const failedPlaceholder = t.editor.domElement?.querySelector('.basehalf-note-media-placeholder')?.textContent ?? null;
	await until('the failure is gone', () => !t.editor.domElement?.querySelector('.basehalf-note-media-placeholder'), 5000);
	t.check('files dropped on the note go in one after another where they were let go, by the one list of media files, and one that fails adds nothing and says why', {
		dropped,
		asPng,
		failed: { placeholder: failedPlaceholder, saved: await t.save() },
	}, {
		dropped: { uploads: ['clip.mp4', 'voice.m4a'], saved: `Start.\n\nSecond.\n\n<video src="${NOTE_STORE}/clip.mp4" controls></video>\n\n<audio src="${NOTE_STORE}/voice.m4a" controls></audio>\n\nThird.\n` },
		asPng: ['dot.png'],
		failed: { placeholder: 'Could not add fail.mov: the disk is full.', saved: `Start.\n\nSecond.\n\n<video src="${NOTE_STORE}/clip.mp4" controls></video>\n\n<audio src="${NOTE_STORE}/voice.m4a" controls></audio>\n\nThird.\n` },
	});

	await noteItems(t);

	const stored = `[notes.md](${NOTE_STORE}/notes.md)\n\n[README](${NOTE_STORE}/README)\n\n[guide.md](guide.md)\n`;
	await t.load(stored);
	await t.frames();
	t.check('a link into the note\'s store is a file block whatever its name, and a link to a note of the workspace stays a link', {
		blocks: t.blocks().map(block => block.type),
		saved: await t.save(),
	}, {
		blocks: ['file', 'file', 'paragraph'],
		saved: stored,
	});
}

/** A picture of 200 by 80 pixels, of one color. */
const WIDE_PICTURE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMgAAABQCAIAAADTD63nAAAA6UlEQVR4nO3SQQkAIADAQNMZzEwGtIRDkIMLsMfGXBuuG88L+JKxSBiLhLFIGIuEsUgYi4SxSBiLhLFIGIuEsUgYi4SxSBiLhLFIGIuEsUgYi4SxSBiLhLFIGIuEsUgYi4SxSBiLhLFIGIuEsUgYi4SxSBiLhLFIGIuEsUgYi4SxSBiLhLFIGIuEsUgYi4SxSBiLhLFIGIuEsUgYi4SxSBiLhLFIGIuEsUgYi4SxSBiLhLFIGIuEsUgYi4SxSBiLhLFIGIuEsUgYi4SxSBiLhLFIGIuEsUgYi4SxSBiLhLFIGIuEsUgYi8QB5TvLZS9xqhUAAAAASUVORK5CYII=';

/**
 * Part i, a picture's edge on a magnified page (note formats, rule 8,
 * criterion 10): with the page drawn at 200% and at 400%, the edge the
 * pointer drags stays within 1 pixel of the pointer, and the width is stored
 * as a whole number of pixels.
 */
async function magnifiedResize(t: INoteFormatsTest): Promise<void> {
	// A level a pinch leaves is a fraction past a whole number, as Card Detail's zoom draws it; at 400% a step of
	// 10 pixels on the screen is 2.5 pixels of the page.
	for (const [level, width] of [[2.0000008, 220], [4, 210]]) {
		await t.load('Resize below.\n');
		await t.frames();
		const [first] = t.document();
		t.editor.insertBlocks([{ type: 'image', props: { url: WIDE_PICTURE } }] as Parameters<typeof t.editor.insertBlocks>[0], first, 'after');
		await until('the picture loads', () => (t.editor.domElement?.querySelector('img') as HTMLImageElement | null)?.naturalWidth === 200);
		// As Card Detail magnifies a note (zoom and outline of a note): the page drawn larger, nothing laid out anew.
		const notePage = document.querySelector<HTMLElement>('.basehalf-markdown-rich-page');
		if (!notePage) {
			throw new Error('The test bed has no page.');
		}
		// Magnified about the picture's corner, as a pinch there does: at 400% the picture still fits the window.
		const corner = t.editor.domElement?.querySelector('img')?.getBoundingClientRect();
		const origin = notePage.getBoundingClientRect();
		notePage.style.transformOrigin = corner ? `${corner.left - origin.left}px ${corner.top - origin.top}px` : '0 0';
		notePage.style.transform = `scale(${level})`;
		const removeZoom = installBaseHalfNoteResizeUnderZoom(window, () => level);
		try {
			await t.frames(4);
			const picture = t.editor.domElement?.querySelector('img')?.getBoundingClientRect();
			if (!picture) {
				throw new Error('The picture is not shown.');
			}
			await t.mouse.move(picture.left + picture.width / 2, picture.top + picture.height / 2);
			await t.frames(4);
			const rightHandle = () => [...document.querySelectorAll('.bn-resize-handle')].map(handle => handle.getBoundingClientRect()).sort((a, b) => b.left - a.left)[0];
			const handle = rightHandle();
			const x = handle.left + handle.width / 2;
			const y = handle.top + handle.height / 2;
			await t.mouse.move(x, y);
			await t.mouse.down();
			const drift: number[] = [];
			for (let step = 1; step <= 4; step++) {
				await t.mouse.move(x + step * 10, y);
				await t.frames(2);
				const now = rightHandle();
				// Within half a pixel is none; -0 is 0.
				drift.push(Math.round(now.left + now.width / 2 - (x + step * 10)) || 0);
			}
			await t.mouse.up();
			await t.frames();
			t.check(`at ${Math.round(level * 100)}% the dragged edge of a picture stays under the pointer, and its width is stored as a whole number`, {
				drift,
				saved: await t.save(),
			}, {
				drift: [0, 0, 0, 0],
				saved: `Resize below.\n\n<img src="${WIDE_PICTURE}" width="${width}">\n`,
			});
		} finally {
			removeZoom();
			notePage.style.transform = '';
			notePage.style.transformOrigin = '';
		}
	}
}

/**
 * Part j, the card's editor (note formats, rule 82): colored and underlined
 * text as Rich's copy puts it on the clipboard pastes colored and
 * underlined into the card's editor, which writes it as Rich writes it.
 */
async function cardEditor(t: INoteFormatsTest): Promise<void> {
	const host = document.createElement('div');
	const unit = document.createElement('div');
	host.append(unit);
	document.body.append(host);
	let written = '';
	const card = createCanvasMarkdownInlineEditor(host, {
		markdown: 'Start.',
		units: [{ id: '0', markdown: 'Start.', prefix: '', separator: '', editable: true, element: unit }],
		// The end of `Start.`: after the unit's and the paragraph's openings.
		selection: { anchor: 8, head: 8 },
		onMarkdownChange: markdown => {
			written = markdown;
		},
	});
	try {
		card.focus();
		const transfer = new DataTransfer();
		transfer.setData('text/html', '<span data-style-type="textColor" data-value="red" style="color:#e8706b;">red</span> and <u>under</u>');
		transfer.setData('text/plain', 'red and under');
		host.querySelector('.ProseMirror')?.dispatchEvent(new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true }));
		await t.frames();
		t.check('red and underlined text copied from Rich pastes red and underlined into the card\'s editor, written as Rich writes it', written, 'Start.<span style="color:#e8706b;">red</span> and <u>under</u>');
	} finally {
		card.destroy();
		host.remove();
	}
}

/** The `n`-th part of a long note of every kind of block, about 2,000 blocks in all with `parts` of 100. */
function longNotePart(n: number): string {
	return [
		...Array.from({ length: 12 }, (_, line) => `Paragraph ${n}.${line} with **bold**, *italic*, <u>underline</u>, <span style="color:#e8706b;">red</span>, and [a link](notes/other-${line}.md).`),
		`- item ${n} one\n- item ${n} two\n- item ${n} three`,
		`<details>\n<summary>Toggle ${n}</summary>\n\nFirst ${n}.\n\nSecond ${n}.\n\n</details>`,
		...(n % 5 === 0 ? [`| A | B | C |\n| --- | --- | --- |\n| a${n} | b | c |\n| d | e | f |`] : []),
		`![](pictures/picture-${n}.png)`,
	].join('\n\n');
}

function percentile(values: readonly number[], share: number): number {
	const sorted = [...values].sort((a, b) => a - b);
	return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
}

/**
 * Part p, the budget of a long note (note formats, criterion 22, plan R2):
 * on a note of about 2,000 blocks, the work of a save after each of 50
 * typed letters, all the editor does after a letter, its 100 toggles
 * looking themselves up among it, and the rules Rich runs after each change.
 * The numbers are logged; the checks hold the budget with room for this
 * headless page.
 */
async function longNote(t: INoteFormatsTest): Promise<void> {
	const note = `${Array.from({ length: 100 }, (_, n) => longNotePart(n)).join('\n\n')}\n`;
	const loadStart = performance.now();
	await t.load(note);
	const loadMs = performance.now() - loadStart;
	t.log('load', Math.round(loadMs));
	await t.frames();
	const blocks = (function count(list: readonly IShortBlock[]): number {
		return list.reduce((sum, block) => sum + 1 + count(block.children ?? []), 0);
	})(t.blocks());
	t.caret('Paragraph 50.6 with');
	const saves: number[] = [];
	const cold = performance.now();
	await t.save();
	const coldMs = performance.now() - cold;
	for (let letter = 0; letter < 50; letter++) {
		await t.keyboard.type('x');
		const start = performance.now();
		await t.save();
		saves.push(performance.now() - start);
	}
	const view = t.editor.prosemirrorView;
	// A letter typed into the long note with all the editor does after it, the lookups of its 100 toggles among it.
	const letters: number[] = [];
	for (let letter = 0; letter < 50; letter++) {
		const start = performance.now();
		view.dispatch(view.state.tr.insertText('z'));
		letters.push(performance.now() - start);
	}
	// The rules after a change, timed on their own: a letter typed into the long note.
	const rules: number[] = [];
	for (let letter = 0; letter < 50; letter++) {
		const typed = view.state.tr.insertText('y');
		const start = performance.now();
		normalizeBaseHalfNote([typed], view.state.apply(typed));
		rules.push(performance.now() - start);
	}
	const measured = {
		blocks,
		loadMs: Math.round(loadMs),
		coldWriteMs: Math.round(coldMs),
		saveP95Ms: Math.round(percentile(saves, 0.95) * 10) / 10,
		letterP95Ms: Math.round(percentile(letters, 0.95) * 10) / 10,
		rulesP95Ms: Math.round(percentile(rules, 0.95) * 100) / 100,
	};
	t.log('long note', measured);
	t.check('on a note of about 2,000 blocks, a save after a typed letter, all the editor does after a letter, and the rules after a change stay in their budget', {
		blocks: blocks >= 1800,
		saveWithin16Ms: measured.saveP95Ms <= 16,
		letterWithin8Ms: measured.letterP95Ms <= 8,
		rulesWithin1Ms: measured.rulesP95Ms <= 1,
		saved: (await t.save()).includes('Paragraph 50.6 with'),
	}, { blocks: true, saveWithin16Ms: true, letterWithin8Ms: true, rulesWithin1Ms: true, saved: true });
}

/** Selects the first text that matches, and gives the editor the keyboard. */
function selectText(t: INoteFormatsTest, text: string): void {
	const view = t.editor.prosemirrorView;
	let at: number | undefined;
	view.state.doc.descendants((node, position) => {
		const offset = at === undefined && node.isText ? (node.text ?? '').indexOf(text) : -1;
		if (offset >= 0) {
			at = position + offset;
		}
		return at === undefined;
	});
	if (at === undefined) {
		throw new Error(`The note has no text "${text}".`);
	}
	view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, at, at + text.length)));
	t.editor.focus();
}

/**
 * Part n, what Rich adjusts after a change and the steps of undo (note
 * formats, rules 28, 29, 58 to 60, 66, and 78): a change that leaves the
 * note in a shape its file cannot store is followed by the least that gives
 * it that shape, in the same step of undo; a format, a nest, a move, a
 * paste, and a change of a block's kind are a step each, and the letters of
 * one caption are one step.
 */
async function shape(t: INoteFormatsTest): Promise<void> {
	// A list item that becomes a paragraph gives its blocks to the note.
	await t.load('- item\n  - sub\n');
	await t.frames();
	t.caret('item', 'start');
	await t.keyboard.press('Backspace');
	await t.frames();
	const madeParagraph = { shown: t.blocks(), saved: await t.save() };
	t.command('undo');
	await t.frames();
	t.check('a block that may not hold blocks gives them to the note after it, in the same step of undo', { madeParagraph, undone: await t.save() }, {
		madeParagraph: { shown: [{ type: 'paragraph', text: 'item' }, { type: 'bulletListItem', text: 'sub' }], saved: 'item\n\n- sub\n' },
		undone: '- item\n  - sub\n',
	});

	await t.load('Some red text.\n');
	await t.frames();
	selectText(t, 'red');
	t.editor.addStyles({ textColor: 'rgb(232, 112, 107)' });
	selectText(t, 'text');
	t.editor.addStyles({ textColor: '#123456' });
	await t.frames();
	t.check('a color of text is a palette color, the one it stands for, or none', await t.save(), 'Some <span style="color:#e8706b;">red</span> text.\n');

	await t.load('Before.\n');
	await t.frames();
	const [before] = t.document();
	t.editor.insertBlocks([
		{ type: 'table', content: { type: 'tableContent', rows: [{ cells: ['a', 'b'] }, { cells: ['c', 'd'] }] } },
		{ type: 'image', props: { url: 'clip.mp4', previewWidth: 300.6 } },
	] as Parameters<typeof t.editor.insertBlocks>[0], before, 'after');
	await t.frames();
	const [, table, video] = t.document() as unknown as readonly { readonly type: string; readonly props: Record<string, unknown>; readonly content?: { readonly headerRows?: number } }[];
	t.check('a table\'s first row is its header, and a picture of a video is a video at a whole width', {
		headerRows: table?.content?.headerRows,
		media: { type: video?.type, previewWidth: video?.props.previewWidth },
	}, { headerRows: 1, media: { type: 'video', previewWidth: 301 } });

	t.editor.insertBlocks([{ type: 'table', content: { type: 'tableContent', rows: [{ cells: [{ type: 'tableCell', props: { colspan: 2 }, content: ['wide'] }] }, { cells: ['x', 'y'] }] } }] as Parameters<typeof t.editor.insertBlocks>[0], before, 'after');
	await t.frames();
	const merged = t.document()[1] as unknown as { readonly content: { readonly rows: readonly { readonly cells: readonly { readonly props: { readonly colspan?: number } }[] }[] } };
	t.check('a merged cell is split, its content in its first cell', merged.content.rows.map(row => row.cells.map(cell => cell.props.colspan)), [[1, 1], [1, 1]]);

	// Steps of undo by kind.
	await t.load('Some text here.\n');
	await t.frames();
	t.caret('here.');
	await t.keyboard.type(' more');
	selectText(t, 'text');
	await t.keyboard.press('Meta+u');
	await t.frames();
	const underlined = await t.save();
	t.command('undo');
	await t.frames();
	const formatUndone = await t.save();
	t.caret('more');
	await t.keyboard.type(' typed');
	t.editor.pasteText(' pasted');
	await t.frames();
	t.command('undo');
	await t.frames();
	t.check('a format and a paste are a step each: undo takes back only them, and not the letters typed before', {
		underlined,
		formatUndone,
		pasteUndone: await t.save(),
	}, {
		underlined: 'Some <u>text</u> here. more\n',
		formatUndone: 'Some text here. more\n',
		pasteUndone: 'Some text here. more typed\n',
	});

	await t.load('- one\n- two\n- three\n');
	await t.frames();
	t.caret('three');
	await t.keyboard.type('!');
	await t.keyboard.press('Shift+Meta+ArrowUp');
	await t.frames();
	const moved = await t.save();
	t.command('undo');
	await t.frames();
	t.check('a move of a block by keys is a step of its own', { moved, undone: await t.save() }, {
		moved: '- one\n- three!\n- two\n',
		undone: '- one\n- two\n- three!\n',
	});

	await t.load('![](pic.png)\n');
	await t.frames();
	const [picture] = t.document();
	for (const caption of ['a', 'ab', 'abc']) {
		const update: Parameters<typeof t.editor.updateBlock>[1] = { props: { caption } };
		t.editor.updateBlock(picture, update);
	}
	await t.frames();
	const captioned = (t.document()[0] as unknown as { readonly props: { readonly caption: string } }).props.caption;
	t.command('undo');
	await t.frames();
	t.check('the letters of one caption, one change after another, are one step', {
		captioned,
		undone: (t.document()[0] as unknown as { readonly props: { readonly caption: string } }).props.caption,
	}, { captioned: 'abc', undone: '' });
}

/**
 * Part g, toggles (note formats, rules 39 to 41): a `<details>` whose parts
 * are blocks of their own is one toggle, open or closed as its file stores
 * it; folding it writes nothing and is no step of undo; a letter typed into
 * one of its blocks changes that block alone.
 */
async function toggles(t: INoteFormatsTest): Promise<void> {
	const note = '<details open>\n<summary>Open one</summary>\n\nfirst child\n\n</details>\n\n<details>\n<summary>Closed one</summary>\n\nsecond child\n\nthird child\n\n</details>\n';
	await t.load(note);
	await t.frames();
	const shown = () => [...(t.editor.domElement?.querySelectorAll('.bn-toggle-wrapper') ?? [])].map(wrapper => wrapper.getAttribute('data-show-children'));
	t.check('two toggles hold their blocks, open and closed as the file stores them, and save as they were', {
		blocks: t.blocks(),
		shown: shown(),
		saved: await t.save(),
	}, {
		blocks: [
			{ type: 'toggleListItem', text: 'Open one', children: [{ type: 'paragraph', text: 'first child' }] },
			{ type: 'toggleListItem', text: 'Closed one', children: [{ type: 'paragraph', text: 'second child' }, { type: 'paragraph', text: 'third child' }] },
		],
		shown: ['true', 'false'],
		saved: note,
	});

	t.editor.domElement?.querySelectorAll<HTMLButtonElement>('.bn-toggle-button')[1]?.click();
	await t.frames();
	t.check('opening a closed toggle shows its blocks, writes nothing, and is no step of undo', {
		shown: shown(),
		saved: await t.save(),
		steps: t.history.current?.undoStack.length,
		stored: Object.keys(localStorage).filter(key => key.startsWith('toggle-')),
	}, { shown: ['true', 'true'], saved: note, steps: 0, stored: [] });

	t.caret('third child');
	await t.keyboard.type('!');
	await t.frames();
	t.check('a letter typed into one block of a toggle changes that block alone', await t.save(), note.replace('third child', 'third child!'));

	const closed = '<details>\n<summary>Closed</summary>\n\nhidden\n\n</details>\n\nafter\n';
	await t.load(closed);
	await t.frames();
	t.caret('after', 'start');
	await t.keyboard.press('Backspace');
	await t.frames();
	t.check('Backspace after a closed toggle opens it, as its hidden block now holds the caret', { shown: shown(), saved: await t.save() }, {
		shown: ['true'],
		saved: '<details>\n<summary>Closed</summary>\n\nhiddenafter\n\n</details>\n',
	});
}

/**
 * Part c, the schema (note formats, rules 1 to 3): no block holds a color of
 * its own or an alignment, and a file holds no caption; the editor draws and
 * writes no such attribute, and a paste brings none.
 */
async function schema(t: INoteFormatsTest): Promise<void> {
	await t.load('A paragraph.\n\n![pic](pic.png)\n\n[handout.pdf](handout.pdf)\n');
	await t.frames();
	const props = (type: string) => Object.keys(t.editor.schema.blockSpecs[type as keyof typeof t.editor.schema.blockSpecs].config.propSchema).sort();
	const drawn = t.editor.domElement?.innerHTML ?? '';
	const html = t.editor.blocksToFullHTML(t.editor.document);
	const pasted = t.editor.tryParseHTMLToBlocks('<p style="text-align:center;color:red;background-color:yellow">centered red</p><img src="pic.png" style="text-align:right">');
	t.check('no block holds a color of its own or an alignment, and a file holds no caption', {
		paragraph: props('paragraph'),
		heading: props('heading'),
		image: props('image'),
		video: props('video'),
		audio: props('audio'),
		file: props('file'),
	}, {
		paragraph: [],
		heading: ['isToggleable', 'level'],
		image: ['caption', 'name', 'previewWidth', 'showPreview', 'url'],
		video: ['caption', 'name', 'previewWidth', 'showPreview', 'url'],
		audio: ['caption', 'name', 'showPreview', 'url'],
		file: ['name', 'url'],
	});
	const looks = /data-(?:text-color|background-color|text-alignment)=/;
	t.check('the editor draws and writes no color of a block and no alignment, and a paste brings none', {
		drawn: looks.test(drawn),
		html: looks.test(html),
		pasted: pasted.map(block => ({ type: block.type, looks: Object.keys(block.props).filter(name => ['textColor', 'backgroundColor', 'textAlignment'].includes(name)) })),
	}, {
		drawn: false,
		html: false,
		pasted: [{ type: 'paragraph', looks: [] }, { type: 'image', looks: [] }],
	});
}

/**
 * Part k, fixed blocks (note formats, rules 47, 57, and 81; criterion 25): a
 * block Rich cannot edit draws a stored color, a sound, and an open toggle as
 * the card does, and no link or picture in it has a title.
 */
async function fixedBlocks(t: INoteFormatsTest): Promise<void> {
	const note = '<mark>Marked</mark> and <span style="color:#e8706b;">red</span> [a link](x.md "Title")\n\n<div>\n<audio src="sound.mp3" controls></audio>\n</div>\n\n<details open class="kept">\n<summary>Open</summary>\n\nInside.\n\n</details>\n';
	await t.load(note);
	await t.frames();
	const fixed = [...(t.editor.domElement?.querySelectorAll('.basehalf-raw-passthrough-rendered') ?? [])];
	const span = fixed[0]?.querySelector<HTMLElement>('span[style]');
	t.check('a fixed block draws a stored color, a sound, and an open toggle, and no title', {
		fixed: fixed.length,
		color: span ? getComputedStyle(span).color : undefined,
		sound: fixed.some(block => block.querySelector('audio') !== null),
		open: fixed.some(block => block.querySelector('details')?.hasAttribute('open') === true),
		titles: fixed.reduce((count, block) => count + block.querySelectorAll('[title]').length, 0),
		saved: await t.save(),
		// The toggle has an attribute Rich cannot write: its first lines and its last line are fixed blocks (rule 42).
	}, { fixed: 4, color: 'rgb(232, 112, 107)', sound: true, open: true, titles: 0, saved: note });
}

/**
 * Part r, file blocks (note formats, rules 12 and 81; criterion 30): the
 * paragraphs that the card and Preview draw as file blocks are the ones Rich
 * reads as file blocks, with the same names and files, and a fixed block
 * draws one as a file block too.
 */
async function fileBlocks(t: INoteFormatsTest): Promise<void> {
	const note = [
		'Start.',
		'[handout.pdf](handout.pdf)',
		'[](empty.pdf)',
		'[**bold**](bold.pdf)',
		'[titled](titled.pdf "Title")',
		'[a note](note.md)',
		'[web](https://example.com/web.pdf)',
		'[absolute](/abs/absolute.pdf)',
		'[anchor](#part)',
		'[no extension](folder/readme)',
		'See [inline.pdf](inline.pdf) here.',
		'[one.pdf](one.pdf) [two.pdf](two.pdf)',
		'[referenced][r]',
		'[r]: referenced.pdf',
		'- item\n\n  [nested.pdf](nested.pdf)\n\n- [own.pdf](own.pdf)',
		'> [quoted.pdf](quoted.pdf)',
		'<details>\n<summary>Toggle</summary>\n\n[toggled.pdf](toggled.pdf)\n\n</details>',
		'[a\\_b.pdf](a_b.pdf)',
		'[笔记.pdf](%E7%AC%94%E8%AE%B0.pdf)',
		'<a href="html.pdf">html.pdf</a>',
		'[UPPER.PDF](UPPER.PDF)',
		'[query.pdf](query.pdf?page=2)',
		'[spaced name.pdf](<spaced name.pdf>)',
		'[a &amp; b.pdf](a&amp;b.pdf)',
	].join('\n\n') + '\n';
	await t.load(note);
	await t.frames();
	const files: { readonly name: string; readonly href: string }[] = [];
	const collect = (blocks: typeof t.editor.document): void => {
		for (const block of blocks) {
			if (block.type === 'file') {
				files.push({ name: block.props.name, href: block.props.url });
			}
			collect(block.children);
		}
	};
	collect(t.editor.document);
	t.check('the card draws a paragraph as a file block where Rich reads a file block, with its name and its file', baseHalfNoteFileLinks(note), files);
	// A paragraph that is one link to a file, in a block Rich cannot edit, shows as a file block there too: an item
	// Rich keeps fixed holds one.
	await t.load('- item <mark>kept</mark>\n\n  [nested.pdf](nested.pdf)\n');
	await t.frames();
	const drawn = [...(t.editor.domElement?.querySelectorAll<HTMLElement>('.basehalf-raw-passthrough-rendered a.bh-md-file') ?? [])];
	t.check('a fixed block draws a paragraph that is one link to a file as a file block, which keeps its address and shows no title',
		drawn.map(link => ({ name: link.textContent, href: link.getAttribute('href'), icon: link.firstElementChild?.getAttribute('class'), title: link.hasAttribute('title') })),
		[{ name: 'nested.pdf', href: 'nested.pdf', icon: 'bh-md-file-icon', title: false }]);
}

/** The workspace's files, as the host answers the list of `[[`. */
async function searchTestFiles(query: string): Promise<readonly IBaseHalfMarkdownRichFileLink[]> {
	const files = [
		{ name: 'plan.md', path: 'notes/plan.md', href: 'plan.md' },
		{ name: 'overview of the whole harbour and its long history.md', path: 'notes/a/folder/with/a/long/name/overview of the whole harbour and its long history.md', href: 'a/folder/with/a/long/name/overview%20of%20the%20whole%20harbour%20and%20its%20long%20history.md' },
	];
	return files.filter(file => file.name.includes(query));
}

/**
 * Part s, the menu of blocks in a note (the menu of blocks in a note): what it
 * holds and how its rows measure, how letters rank them, the one row that is lit,
 * where the add button's line goes, that a line that stays empty leaves the note
 * and undo and redo as they were, and that a choice is one step of undo.
 */
async function blockMenu(t: INoteFormatsTest): Promise<void> {
	const menu = () => document.querySelector<HTMLElement>('.basehalf-note-menu');
	const titles = () => [...document.querySelectorAll('.basehalf-note-menu-row .basehalf-note-menu-title')].map(title => title.textContent);
	const lit = () => [...document.querySelectorAll('.basehalf-note-menu-row[aria-selected="true"] .basehalf-note-menu-title')].map(title => title.textContent);
	const groups = () => [...document.querySelectorAll('.basehalf-note-menu-group')].map(group => group.textContent);
	const steps = () => ({ undo: t.history.current?.undoStack.length ?? 0, redo: t.history.current?.redoStack.length ?? 0 });
	const caretBlock = () => t.editor.getTextCursorPosition().block;
	const shown = async (what: string, condition: () => boolean) => {
		await until(what, condition);
		await t.frames();
	};
	const blockWith = (text: string): string => {
		const find = (blocks: readonly unknown[]): string | undefined => {
			for (const block of blocks as readonly { readonly id: string; readonly content?: unknown; readonly children: readonly unknown[] }[]) {
				if (Array.isArray(block.content) && inlineText(block.content).includes(text)) {
					return block.id;
				}
				const inner = find(block.children);
				if (inner) {
					return inner;
				}
			}
			return undefined;
		};
		const id = find(t.editor.document);
		if (!id) {
			throw new Error(`The note has no block with "${text}".`);
		}
		return id;
	};
	const add = async (text: string) => {
		t.addedLine.add(blockWith(text));
		await shown('the menu is open', () => menu() !== null);
	};
	const closed = () => shown('the menu is closed', () => menu() === null);
	const twoLines = 'One\n\nTwo\n';
	const twoBlocks = [{ type: 'paragraph', text: 'One' }, { type: 'paragraph', text: 'Two' }];

	// What it holds, and how it measures.
	await t.load(twoLines);
	await add('One');
	const box = menu()!.getBoundingClientRect();
	const rowBoxes = [...document.querySelectorAll<HTMLElement>('.basehalf-note-menu-row')].map(row => row.getBoundingClientRect().height);
	t.check('the add button\'s menu holds every block in one order, in three groups, one row lit', {
		titles: titles(),
		groups: groups(),
		lit: lit(),
		forms: [...document.querySelectorAll('.basehalf-note-menu-form')].map(form => form.textContent),
	}, {
		titles: ['Paragraph', 'Heading 1', 'Heading 2', 'Heading 3', 'Bullet List', 'Numbered List', 'Check List', 'Toggle List', 'Quote', 'Code Block', 'Table', 'Divider', 'Image', 'Video', 'Audio', 'File', 'Link to File', 'Toggle Heading 1', 'Toggle Heading 2', 'Toggle Heading 3', 'Heading 4', 'Heading 5', 'Heading 6', 'Emoji'],
		groups: ['Basic', 'Media and Files', 'More'],
		lit: ['Paragraph'],
		forms: ['#', '##', '###', '-', '1.', '[ ]', '>', '```', '---', '[[', '####', '#####', '######', ':'],
	});
	t.check('it is 280 px wide and at most 428 px tall, and each of its rows is one line of 30 px', { width: box.width, tall: box.height <= 428, rows: [...new Set(rowBoxes)] }, { width: 280, tall: true, rows: [30] });
	const line = t.blocks();
	t.check('the new line is under the line of the button, with the caret in it', { line, caret: caretBlock().id === t.document()[1].id }, { line: [twoBlocks[0], { type: 'paragraph', text: '' }, twoBlocks[1]], caret: true });

	// Escape: the line goes, and the note, undo, redo, and the caret are as they were.
	await t.keyboard.press('Escape');
	await closed();
	t.check('Escape closes the menu, and the line goes', t.blocks(), twoBlocks);
	t.check('undo and redo are as before the click: nothing to undo', steps(), { undo: 0, redo: 0 });

	t.caret('One');
	await t.keyboard.type('x');
	await t.frames();
	t.command('undo');
	await t.frames();
	const beforeAdd = steps();
	t.caret('Two', 'start');
	const caretBefore = t.editor.prosemirrorView.state.selection.from;
	await add('One');
	await t.keyboard.press('Escape');
	await closed();
	t.check('a redo that waited still waits after a canceled add, and the caret is back', { steps: steps(), caret: t.editor.prosemirrorView.state.selection.from }, { steps: beforeAdd, caret: caretBefore });
	t.command('redo');
	await t.frames();
	t.check('and it still works', t.blocks()[0].text, 'Onex');
	t.command('undo');
	await t.frames();

	// A choice is one step, however long the menu stayed open and whatever was typed.
	await t.load(twoLines);
	const unchanged = await t.save();
	await add('One');
	await t.keyboard.type('heading 2');
	await new Promise(resolve => setTimeout(resolve, 700));
	await t.keyboard.press('Enter');
	await closed();
	t.check('Heading 2 chosen after letters: the block is where the line was, without the letters', t.blocks(), [twoBlocks[0], { type: 'heading', text: '' }, twoBlocks[1]]);
	t.check('and the caret is in it', caretBlock().type, 'heading');
	t.check('one step of undo holds the line and the block', steps(), { undo: 1, redo: 0 });
	t.command('undo');
	await t.frames();
	t.check('one undo gives the note back', { blocks: t.blocks(), saved: await t.save() }, { blocks: twoBlocks, saved: unchanged });
	t.command('redo');
	await t.frames();
	t.check('one redo makes the block again', t.blocks()[1].type, 'heading');

	// One row is lit, and the pointer's move makes it current.
	await t.load(twoLines);
	await add('One');
	const quote = [...document.querySelectorAll<HTMLElement>('.basehalf-note-menu-row')].find(row => row.textContent?.startsWith('Quote'))!.getBoundingClientRect();
	await t.mouse.move(quote.x + 40, quote.y + 15, 2);
	await t.frames();
	t.check('the row under a moved pointer is the one lit', lit(), ['Quote']);
	await t.keyboard.press('ArrowDown');
	await t.frames();
	t.check('the keys move that one', lit(), ['Code Block']);
	await t.keyboard.press('Enter');
	await closed();
	t.check('and Enter chooses it', t.blocks()[1].type, 'codeBlock');
	await t.mouse.move(5, 5);

	await t.load(twoLines);
	await add('One');
	for (let press = 0; press < 13; press++) {
		await t.keyboard.press('ArrowDown');
	}
	await t.frames();
	const image = document.querySelector<HTMLElement>('.basehalf-note-menu-row[aria-selected="true"]')!.getBoundingClientRect();
	const shownBox = menu()!.getBoundingClientRect();
	t.check('a row the keys reach is scrolled into view', { row: lit(), inView: image.top >= shownBox.top && image.bottom <= shownBox.bottom }, { row: ['Video'], inView: true });
	await t.keyboard.press('Escape');
	await closed();

	// Letters.
	await add('One');
	await t.keyboard.type('he');
	await shown('letters narrow the list', () => titles().length < 24);
	t.check('letters rank the rows, and the list has no group names', { first: titles()[0], lit: lit(), groups: groups(), width: menu()!.getBoundingClientRect().width }, { first: 'Heading 1', lit: ['Heading 1'], groups: [], width: 280 });
	await t.keyboard.type('qq');
	await shown('nothing is found', () => titles().length === 0);
	t.check('with nothing found it says so at the same width', { text: menu()!.textContent, width: menu()!.getBoundingClientRect().width }, { text: en.suggestion_menu.no_items_title, width: 280 });
	await t.keyboard.press('Enter');
	await closed();
	t.check('Enter then does what it does in the note, and the line stays with its letters', t.blocks().map(block => block.text), ['One', 'heqq', '', 'Two']);

	await t.load(twoLines);
	await add('One');
	await t.keyboard.type('written');
	await shown('nothing is found', () => titles().length === 0);
	await t.keyboard.press('Escape');
	await closed();
	t.check('a line with letters stays after Escape', t.blocks().map(block => block.text), ['One', 'written', 'Two']);
	t.command('undo');
	await t.frames();
	t.check('undo takes the letters away, and the line stays', t.blocks().map(block => block.text), ['One', '', 'Two']);
	t.command('undo');
	await t.frames();
	t.check('the next undo takes the line away', t.blocks(), twoBlocks);

	// Other ways of leaving: Backspace, undo, a click elsewhere, and a click into the line.
	await t.load(twoLines);
	await add('One');
	await t.keyboard.press('Backspace');
	await closed();
	await t.frames();
	t.check('Backspace in the new line leaves all as it was', { blocks: t.blocks(), steps: steps() }, { blocks: twoBlocks, steps: { undo: 0, redo: 0 } });

	await add('One');
	t.command('undo');
	await closed();
	await t.frames();
	t.check('undo while the menu is open leaves all as it was', { blocks: t.blocks(), steps: steps() }, { blocks: twoBlocks, steps: { undo: 0, redo: 0 } });

	await t.load('One\n\nTwo\n\nThree\n\nFour\n');
	await add('One');
	const aimedAt = document.querySelector<HTMLElement>(`[data-id="${blockWith('Three')}"] .bn-inline-content`)!.getBoundingClientRect();
	// To the right of the menu, which covers the start of that line.
	await t.mouse.click(aimedAt.x + 320, aimedAt.y + aimedAt.height / 2);
	await closed();
	await until('the line goes', () => t.blocks().length === 4);
	await t.frames();
	t.check('a click elsewhere puts the caret where the user aimed, and the line goes', { caret: inlineText(caretBlock().content as readonly unknown[]), steps: steps() }, { caret: 'Three', steps: { undo: 0, redo: 0 } });

	await t.load(twoLines);
	await add('One');
	const newLine = document.querySelector<HTMLElement>(`[data-id="${t.document()[1].id}"] .bn-inline-content`)!.getBoundingClientRect();
	await t.mouse.click(newLine.x + 10, newLine.y + newLine.height / 2);
	await closed();
	await t.frames(4);
	t.check('a click into the new line keeps it', t.blocks().map(block => block.text), ['One', '', 'Two']);

	// Where the line goes.
	await t.load([
		'- Parent', '  - Child', '',
		'<details open>', '<summary>Open toggle</summary>', '', 'Inside the open.', '', '</details>', '',
		'<details>', '<summary>Closed toggle</summary>', '', 'Inside the closed.', '', '</details>', '',
		'```', 'code', '```', '',
		'After.', '',
	].join('\n'));
	const before = t.blocks();
	await add('Parent');
	t.check('beside a list item with children, the line is their first child', t.blocks()[0].children?.map(child => child.text), ['', 'Child']);
	await t.keyboard.press('Escape');
	await closed();
	await add('Open toggle');
	t.check('beside an open toggle, the line is its first child', t.blocks()[1].children?.map(child => child.text), ['', 'Inside the open.']);
	await t.keyboard.press('Escape');
	await closed();
	await add('Closed toggle');
	t.check('beside a closed toggle, the line follows it', { children: t.blocks()[2].children?.map(child => child.text), next: t.blocks()[3] }, { children: ['Inside the closed.'], next: { type: 'paragraph', text: '' } });
	await t.keyboard.press('Escape');
	await closed();
	t.check('and each of those lines went as it came', t.blocks(), before);

	await t.load('```\n```\n\nAfter.\n');
	await add('After.');
	await t.keyboard.press('Escape');
	await closed();
	t.addedLine.add(t.document()[0].id);
	await shown('the menu opens under an empty code block', () => menu() !== null);
	t.check('beside an empty code block the button makes a line after it, as `/` does not work in code', t.blocks().map(block => block.type), ['codeBlock', 'paragraph', 'paragraph']);
	await t.keyboard.press('Escape');
	await closed();

	await t.load('One\n\n\n\nTwo\n');
	t.editor.insertBlocks([{ type: 'paragraph' }], t.document()[0], 'after');
	await t.frames();
	const emptyBefore = t.blocks();
	t.addedLine.add(t.document()[1].id);
	await shown('the menu opens on the empty line', () => menu() !== null);
	t.check('beside an empty line the button makes no line', t.blocks(), emptyBefore);
	await t.keyboard.press('Escape');
	await closed();
	t.check('and Escape leaves that line', t.blocks(), emptyBefore);

	// Emoji and Link to File open their own lists, and put nothing into the note until something is chosen.
	await t.load(twoLines);
	await add('One');
	await t.keyboard.type('emoji');
	await t.keyboard.press('Enter');
	await shown('the list of emoji is open', () => document.querySelector('.bn-grid-suggestion-menu') !== null);
	t.check('Emoji puts no letter into the line', t.blocks()[1], { type: 'paragraph', text: '' });
	await t.keyboard.press('Escape');
	await shown('the list of emoji is closed', () => document.querySelector('.bn-grid-suggestion-menu') === null);
	await t.frames();
	t.check('and Escape from it leaves all as it was', { blocks: t.blocks(), steps: steps() }, { blocks: twoBlocks, steps: { undo: 0, redo: 0 } });

	await add('One');
	await t.keyboard.type('link');
	await t.keyboard.press('Enter');
	await shown('the list of files is open', () => menu()?.classList.contains('wide') === true && titles().length > 0);
	t.check('Link to File opens the list of `[[`, wide, with the rest of each path', {
		titles: titles(),
		details: [...document.querySelectorAll('.basehalf-note-menu-detail')].map(detail => detail.textContent),
		width: menu()!.getBoundingClientRect().width,
		line: t.blocks()[1],
	}, {
		titles: ['plan.md', 'overview of the whole harbour and its long history.md'],
		details: ['notes', 'notes/a/folder/with/a/long/name'],
		width: 360,
		line: { type: 'paragraph', text: '' },
	});
	const rowHeights = [...document.querySelectorAll<HTMLElement>('.basehalf-note-menu-row')].map(row => row.getBoundingClientRect().height);
	t.check('a long name stays on one line', [...new Set(rowHeights)], [30]);
	await t.keyboard.press('Enter');
	await closed();
	t.check('a chosen file is a link in the line', t.blocks()[1].text?.trim(), 'plan.md');

	// `/`.
	await t.load('Line\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n');
	t.caret('Line');
	await t.keyboard.type('/');
	await shown('`/` opens the menu', () => menu() !== null);
	await t.keyboard.press('Escape');
	await closed();
	t.check('a `/` the user typed stays after Escape', t.blocks()[0].text, 'Line/');
	t.caret('2');
	await t.keyboard.type('/');
	await t.frames(4);
	t.check('`/` in a table cell opens no menu', menu(), null);

	// The words of the window's language, and letters of any language.
	await t.load(twoLines);
	const english = t.editor.dictionary;
	document.documentElement.lang = 'zh-CN';
	Object.assign(t.editor, { dictionary: zh });
	await add('One');
	t.check('in Chinese the rows have the editor\'s words, in BaseHalf\'s groups', { first: titles().slice(0, 2), link: titles()[16], groups: groups() }, { first: ['段落', '一级标题'], link: '链接到文件', groups: ['基础', '媒体和文件', '更多'] });
	await t.keyboard.type('image');
	await shown('English letters find a row of a Chinese list', () => titles().length < 24);
	t.check('English letters find a row in a Chinese window', titles()[0], '图片');
	await t.keyboard.press('Escape');
	await closed();
	document.documentElement.lang = 'en';
	Object.assign(t.editor, { dictionary: english });
	await t.load(twoLines);
	await add('One');
	await t.keyboard.insertText('图片');
	await shown('Chinese letters find a row of an English list', () => titles().length < 24);
	t.check('and Chinese letters in an English one', titles()[0], 'Image');
	await t.keyboard.press('Escape');
	await closed();

	// What the rows' forms say.
	await t.load('Start\n');
	const forms: readonly (readonly [string, string, unknown?])[] = [
		['# ', 'heading', 1], ['## ', 'heading', 2], ['### ', 'heading', 3], ['#### ', 'heading', 4], ['##### ', 'heading', 5], ['###### ', 'heading', 6],
		['- ', 'bulletListItem'], ['1. ', 'numberedListItem'], ['[ ] ', 'checkListItem'], ['> ', 'quote'], ['``` ', 'codeBlock'], ['---', 'divider'],
	];
	for (const [form, type, level] of forms) {
		await t.load('Start\n');
		t.editor.insertBlocks([{ type: 'paragraph' }], t.document()[0], 'after');
		t.caret(1);
		await t.keyboard.type(form);
		await t.frames();
		const made = t.document()[1];
		t.check(`\`${form.trim()}\` makes its block`, { type: made.type, level: (made.props as { readonly level?: number }).level }, { type, level });
	}
	await t.load('Start\n');
	t.editor.insertBlocks([{ type: 'paragraph' }], t.document()[0], 'after');
	t.caret(1);
	await t.keyboard.type('[[');
	await shown('`[[` opens the list of files', () => menu()?.classList.contains('wide') === true);
	await t.keyboard.press('Escape');
	await closed();
	await t.load('Start\n');
	t.editor.insertBlocks([{ type: 'paragraph' }], t.document()[0], 'after');
	t.caret(1);
	await t.keyboard.type(':sm');
	await shown('`:` and letters open the list of emoji', () => document.querySelector('.bn-grid-suggestion-menu') !== null);
	await t.keyboard.press('Escape');
	await shown('the list of emoji is closed', () => document.querySelector('.bn-grid-suggestion-menu') === null);

	// A file chooser opened from the add button's menu: the line waits under it.
	await t.load(twoLines);
	await add('One');
	await t.keyboard.press('Escape');
	await closed();
	const nothing = steps();
	await add('One');
	const ended = t.addedLine.holdForChooser();
	t.editor.getExtension(SuggestionMenu)?.closeMenu();
	await closed();
	t.addedLine.settle();
	await t.frames();
	t.check('the line waits under the chooser', t.blocks().map(block => block.text), ['One', '', 'Two']);
	ended();
	await t.frames();
	t.check('Cancel leaves all as it was', { blocks: t.blocks(), steps: steps() }, { blocks: twoBlocks, steps: nothing });

	await t.load(twoLines);
	const beforeFile = await t.save();
	await add('One');
	const endedAfterFile = t.addedLine.holdForChooser();
	t.editor.getExtension(SuggestionMenu)?.closeMenu();
	await closed();
	await addBaseHalfNoteFile(t.editor, new File(['x'], 'chosen.png', { type: 'image/png' }));
	await t.frames();
	endedAfterFile();
	t.check('a chosen file takes the place of the line', t.blocks().map(block => block.type), ['paragraph', 'image', 'paragraph']);
	t.check('in one step of undo', steps(), { undo: 1, redo: 0 });
	t.command('undo');
	await t.frames();
	t.check('one undo gives the note back, with no line left', { blocks: t.blocks(), saved: await t.save() }, { blocks: twoBlocks, saved: beforeFile });
}

/**
 * Part u, comments on a note in its Rich view of Card Detail (comments): a wavy line
 * under each passage and a mark beside it, no highlights, passages that follow
 * an edit, and a note whose Markdown and undo know nothing of them.
 */
async function comments(t: INoteFormatsTest): Promise<void> {
	if (t.mode === 'baseline') {
		t.log('comments', 'Rich had no comments before D135');
		return;
	}
	const view = t.editor.prosemirrorView;
	await t.load('# Comments\n\nBackprop sends the error back layer by layer.\n\nVanishing gradients starve the first layers.\n');
	await t.frames();
	const saved = await t.save();
	const comment = (id: string, quote: string, color: BaseHalfCommentColor, text: string): IBaseHalfComment => ({ id, quote, color, text, replies: [] });
	// A highlight in a note's file is kept and not shown; a comment just made, without words yet, is shown.
	setBaseHalfNoteComments(view, [
		comment('aaaaaaaa', 'the error back', 'yellow', 'why?'),
		comment('bbbbbbbb', 'Vanishing gradients', 'yellow', 'starve?'),
		comment('cccccccc', 'residual connections', 'yellow', 'see'),
		comment('eeeeeeee', 'first layers', 'green', ''),
		comment('ffffffff', 'layer by layer', 'yellow', ''),
	], undefined, new Set(['ffffffff']));
	await t.frames();
	const waves = () => [...view.dom.querySelectorAll<HTMLElement>('.note-comment-wave')].map(wave => wave.textContent);
	const marks = () => [...view.dom.querySelectorAll<HTMLElement>('.note-comment-mark')].map(mark => `${mark.dataset.comment}${mark.classList.contains('missing') ? ' (not found)' : ''}`).sort();
	t.check('each comment\'s passage has the wavy line, the one just made too, and a highlight shows nothing', waves(), ['the error back', 'layer by layer', 'Vanishing gradients']);
	t.check('each comment has a mark, and one whose passage is not found has its own', marks(), ['aaaaaaaa', 'bbbbbbbb', 'cccccccc (not found)', 'ffffffff']);
	t.check('the wavy line is the yellow wave under the text', getComputedStyle(view.dom.querySelector<HTMLElement>('.note-comment-wave')!).backgroundImage.includes('svg'), true);
	// Two comments that begin on the same line: their marks stand one under the other.
	setBaseHalfNoteComments(view, [
		comment('aaaaaaaa', 'the error back', 'yellow', 'why?'),
		comment('bbbbbbbb', 'Vanishing gradients', 'yellow', 'starve?'),
		comment('cccccccc', 'residual connections', 'yellow', 'see'),
		comment('dddddddd', 'Backprop sends', 'yellow', 'and this?'),
	]);
	await t.frames();
	const waveTop = (id: string) => view.dom.querySelector<HTMLElement>(`.note-comment-wave[data-comment="${id}"]`)!.getBoundingClientRect().top;
	const markBox = (id: string) => view.dom.querySelector<HTMLElement>(`.note-comment-mark[data-comment="${id}"]`)!.getBoundingClientRect();
	const [first, second] = [markBox('dddddddd'), markBox('aaaaaaaa')];
	t.check('the marks of two comments that begin on the same line do not cover each other', {
		sameLine: waveTop('dddddddd') === waveTop('aaaaaaaa'),
		apart: second.top >= first.bottom || first.top >= second.bottom,
	}, { sameLine: true, apart: true });
	setBaseHalfNoteComments(view, [
		comment('aaaaaaaa', 'the error back', 'yellow', 'why?'),
		comment('bbbbbbbb', 'Vanishing gradients', 'yellow', 'starve?'),
		comment('cccccccc', 'residual connections', 'yellow', 'see'),
	]);
	await t.frames();
	t.check('showing comments is no step of undo', t.command('undo'), false);
	t.check('the Markdown holds no trace of them', await t.save(), saved);

	const editsBefore = noteCommentEdits.count;
	t.caret('the error', 'end');
	await t.keyboard.type(' signal');
	await t.frames();
	t.check('text typed inside a passage joins it, and the comment quotes it anew', {
		waves: waves(),
		quotes: baseHalfNoteCommentFollowUps(view.state).map(followed => followed.quote),
	}, { waves: ['the error signal back', 'Vanishing gradients'], quotes: ['the error signal back'] });
	t.check('an edit tells the comments, which quote their passages anew a moment later', noteCommentEdits.count > editsBefore, true);
	// The comments come again before the new words are written, as after a change of another comment.
	setBaseHalfNoteComments(view, [
		comment('aaaaaaaa', 'the error back', 'yellow', 'why?'),
		comment('bbbbbbbb', 'Vanishing gradients', 'yellow', 'starve, really?'),
		comment('cccccccc', 'residual connections', 'yellow', 'see'),
	]);
	await t.frames();
	t.check('a passage being edited keeps its comment when the comments come again before its new words are written', waves(), ['the error signal back', 'Vanishing gradients']);
	t.caret('signal back', 'end');
	await t.keyboard.type('wards');
	t.caret('sends ', 'end');
	await t.keyboard.type('all ');
	await t.frames();
	t.check('text typed at either end of a passage stays out of it', waves()[0], 'the error signal back');

	// A comment's passage deleted whole, then given back by undo.
	const passage = 'Vanishing gradients';
	let from = -1;
	view.state.doc.descendants((node, position) => {
		const offset = from < 0 && node.isText ? (node.text ?? '').indexOf(passage) : -1;
		if (offset >= 0) {
			from = position + offset;
		}
		return from < 0;
	});
	view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, from, from + passage.length)));
	t.editor.focus();
	await t.keyboard.press('Backspace');
	await t.frames();
	t.check('a passage deleted whole leaves its comment not found', marks(), ['aaaaaaaa', 'bbbbbbbb (not found)', 'cccccccc (not found)']);
	t.command('undo');
	await t.frames();
	t.check('undo gives the comment its passage back', { underlined: waves().includes('Vanishing gradients'), marks: marks() }, { underlined: true, marks: ['aaaaaaaa', 'bbbbbbbb', 'cccccccc (not found)'] });

	// The shared document's binding writes an undo as a new document: the passage follows the part that changed.
	t.history.current?.stopCapturing();
	const passageBefore = waves()[0];
	t.caret('the error', 'end');
	await t.keyboard.type(' X');
	await t.frames();
	t.history.current?.stopCapturing();
	t.command('undo');
	await t.frames();
	t.check('undo of words typed inside a passage keeps its comment there', { passage: waves()[0], marks: marks() }, { passage: passageBefore, marks: ['aaaaaaaa', 'bbbbbbbb', 'cccccccc (not found)'] });
}

/**
 * Part v, the words typed in a comment's sticky note (comments, rule 14), which the readers of PDFs and books and the
 * Rich view share: the comment's own, the user's replies, and the Reply line. All are kept without a key to press.
 */
async function commentNote(t: INoteFormatsTest): Promise<void> {
	if (t.mode === 'baseline') {
		t.log('comment note', 'Rich had no comments before D135');
		return;
	}
	const labels = { comment: 'Comment', commentPlaceholder: 'Comment', reply: 'Reply', delete: 'Delete', growBranch: 'Grow branch', yellow: 'Yellow', green: 'Green', blue: 'Blue', pink: 'Pink', purple: 'Purple' };
	const passage: IBaseHalfComment = { id: 'aaaaaaaa', quote: 'the error back', color: 'yellow', text: 'why?', at: '2026-12-03T09:00:00Z', replies: [] };
	const agent = (text: string): IBaseHalfCommentReply => ({ text, by: 'Claude Code', at: '2026-12-03T09:01:00Z' });
	// What the window does: it keeps each change in the file, and sends the page the comments a moment later.
	const file: { comment: IBaseHalfComment | undefined; steps: string[] } = { comment: passage, steps: [] };
	const said: string[] = [];
	const words = () => file.comment && { text: file.comment.text, replies: file.comment.replies.map(reply => `${reply.by ?? 'me'}: ${reply.text}`) };
	const send = () => notes.update(file.comment ? [file.comment] : []);
	const notes = new CommentNotes({
		root: document.body,
		labels,
		change: (step, comment) => {
			file.steps.push(step);
			file.comment = comment;
			window.setTimeout(send, 20);
		},
		saved: request => said.push(`${request} after ${file.steps.length}`),
		focus: () => undefined,
		discard: () => undefined
	});
	const anchor = new DOMRect(300, 200, 14, 14);
	const inNote = <T extends HTMLElement>(selector: string) => document.querySelector<T>(`.comment-note.open ${selector}`)!;
	const shown = () => ({
		text: inNote('.comment-text').textContent,
		replies: [...document.querySelectorAll('.comment-note.open .comment-reply-text')].map(reply => reply.textContent),
		line: document.querySelector('.comment-note.open .comment-reply-field')?.textContent
	});
	const click = async (element: Element) => {
		const { left, top, width, height } = element.getBoundingClientRect();
		await t.mouse.click(left + width / 2, top + height / 2);
	};
	const pause = (milliseconds: number) => new Promise<void>(resolve => window.setTimeout(resolve, milliseconds));
	const start = (comment: IBaseHalfComment = passage) => {
		notes.close();
		file.comment = comment;
		file.steps = [];
		notes.open(comment, anchor);
	};

	start();
	await click(inNote('.comment-reply-field'));
	await t.keyboard.type('because');
	t.check('a reply being typed is not kept at each key', [...file.steps], []);
	await pause(1_150);
	t.check('a reply is kept a second after the typing stops, and stays in the Reply line', { steps: [...file.steps], kept: words(), shown: shown() }, {
		steps: ['reply'],
		kept: { text: 'why?', replies: ['me: because'] },
		shown: { text: 'why?', replies: [], line: 'because' }
	});
	await t.keyboard.type(' of that');
	await pause(1_150);
	t.check('words typed on in the line change that reply', { steps: [...file.steps], kept: words(), shown: shown() }, {
		steps: ['reply', 'edit'],
		kept: { text: 'why?', replies: ['me: because of that'] },
		shown: { text: 'why?', replies: [], line: 'because of that' }
	});
	await t.keyboard.type(', see');
	file.comment = { ...file.comment!, replies: [...file.comment!.replies, agent('It is the chain rule.')] };
	send();
	t.check('a reply that an agent writes meanwhile shows, and the line keeps its words', shown(), {
		text: 'why?',
		replies: ['It is the chain rule.'],
		line: 'because of that, see'
	});
	await t.mouse.click(20, 400);
	t.check('a click outside keeps what was typed last, and closes the note', { steps: [...file.steps], kept: words(), open: notes.isOpen }, {
		steps: ['reply', 'edit', 'edit'],
		kept: { text: 'why?', replies: ['me: because of that, see', 'Claude Code: It is the chain rule.'] },
		open: false
	});

	start();
	await click(inNote('.comment-reply-field'));
	await t.keyboard.type('yes');
	await t.keyboard.press('Enter');
	t.check('Enter puts the reply under the others and empties the line', { steps: [...file.steps], kept: words(), shown: shown() }, {
		steps: ['reply'],
		kept: { text: 'why?', replies: ['me: yes'] },
		shown: { text: 'why?', replies: ['yes'], line: '' }
	});
	await click(inNote('.comment-reply-field'));
	await t.keyboard.type('no');
	await click(inNote('.comment-text'));
	await t.keyboard.press('End');
	await t.keyboard.type(' how?');
	t.check('typing in the comment leaves the reply in the line, which was kept when the keyboard left it', { kept: words(), shown: shown() }, {
		kept: { text: 'why?', replies: ['me: yes', 'me: no'] },
		shown: { text: 'why? how?', replies: ['yes'], line: 'no' }
	});
	await t.keyboard.press('Escape');
	t.check('Escape keeps the comment\'s words', { kept: words(), open: notes.isOpen }, { kept: { text: 'why? how?', replies: ['me: yes', 'me: no'] }, open: false });

	start({ ...passage, replies: [{ text: 'first', at: '2026-12-03T09:02:00Z' }, { text: 'second', at: '2026-12-03T09:03:00Z' }] });
	await click(inNote('.comment-reply-text'));
	await t.keyboard.press('End');
	await t.keyboard.type(' one');
	await pause(1_150);
	t.check('a reply that is changed is kept a second after the typing stops', { steps: [...file.steps], kept: words() }, { steps: ['edit'], kept: { text: 'why?', replies: ['me: first one', 'me: second'] } });
	for (let index = 0; index < 'first one'.length; index++) {
		await t.keyboard.press('Backspace');
	}
	await pause(1_150);
	t.check('a reply whose words are all removed stays while the keyboard is in it', words(), { text: 'why?', replies: ['me: first one', 'me: second'] });
	await click(inNote('.comment-reply-field'));
	t.check('it goes once the keyboard leaves it', { kept: words(), shown: shown() }, { kept: { text: 'why?', replies: ['me: second'] }, shown: { text: 'why?', replies: ['second'], line: '' } });

	start();
	await click(inNote('.comment-reply-field'));
	await t.keyboard.type('kept');
	window.dispatchEvent(new MessageEvent('message', { data: { type: 'basehalf.comments.save', request: 'r1' } }));
	t.check('the window has the words kept before it leaves Card Detail', { said: [...said], kept: words() }, { said: ['r1 after 1'], kept: { text: 'why?', replies: ['me: kept'] } });
	await pause(50);
	inNote('.comment-reply-field').blur();
	// Undo of the step takes the reply away while its note is open.
	file.comment = passage;
	send();
	t.check('a reply that went elsewhere goes from the line', { kept: words(), shown: shown() }, { kept: { text: 'why?', replies: [] }, shown: { text: 'why?', replies: [], line: '' } });
	notes.close();
	t.check('and it is not written again', { steps: [...file.steps], kept: words() }, { steps: ['reply'], kept: { text: 'why?', replies: [] } });

	start();
	await click(inNote('.comment-reply-field'));
	const line = inNote('.comment-reply-field');
	line.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
	await t.keyboard.insertText('yinwei');
	await pause(1_150);
	t.check('what an input method is still composing is not kept', [...file.steps], []);
	line.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
	await pause(1_150);
	t.check('it is kept once it is composed', { steps: [...file.steps], kept: words() }, { steps: ['reply'], kept: { text: 'why?', replies: ['me: yinwei'] } });
	notes.close();

	start();
	await click(inNote('.comment-text'));
	await t.keyboard.press('End');
	for (let index = 0; index < 'why?'.length; index++) {
		await t.keyboard.press('Backspace');
	}
	await pause(1_150);
	t.check('while a note holds no words, nothing of them is kept, and there is no Reply line', { steps: [...file.steps], kept: words(), line: shown().line }, { steps: [], kept: { text: 'why?', replies: [] }, line: undefined });
	await t.keyboard.press('Escape');
	t.check('closing it so deletes its comment', { steps: [...file.steps], kept: words() }, { steps: ['delete'], kept: undefined });
}

/**
 * Part t, the title line (note title, "The title line and the text under it";
 * D136): every note starts with its title line, the note's first heading or
 * an empty one that shows a pale `Title` and writes nothing; there is a line
 * to type in under it; Enter in the title line ends the title, Backspace at
 * its start does nothing, and a press below it goes to the text under it; a
 * title line made text is followed by an empty one in the same step of undo;
 * an empty title line that Rich added gives way to a heading made under it;
 * and a title emptied above a heading stays, and writes `#`.
 */
async function titleLine(t: INoteFormatsTest): Promise<void> {
	const raw = () => shortBlocks(t.editor.document);
	const caretText = () => {
		const { $from } = t.editor.prosemirrorView.state.selection;
		return { type: $from.parent.type.name, text: $from.parent.textContent, offset: $from.parentOffset };
	};
	const placeholder = () => {
		const first = t.editor.domElement?.querySelector<HTMLElement>('.bn-block-content');
		return first?.hasAttribute('data-basehalf-title-line') ? { word: first.dataset.placeholder, shown: getComputedStyle(first, '::after').content } : undefined;
	};

	// A note without text: the title line with the caret in it, a line under it, and nothing written.
	await t.load('');
	await t.frames();
	t.editor.focus();
	t.check('a note without text starts at an empty title line that shows Title, with a line under it, and writes nothing', {
		blocks: raw(),
		caret: caretText(),
		placeholder: placeholder(),
		saved: await t.save(),
	}, {
		blocks: [{ type: 'heading', text: '' }, { type: 'paragraph', text: '' }],
		caret: { type: 'heading', text: '', offset: 0 },
		placeholder: { word: 'Title', shown: '"Title"' },
		saved: '',
	});
	await t.keyboard.type('Anatomy');
	await t.frames();
	t.check('what is typed there is the title', { blocks: raw(), placeholder: placeholder(), saved: await t.save() }, {
		blocks: [{ type: 'heading', text: 'Anatomy' }, { type: 'paragraph', text: '' }],
		placeholder: undefined,
		saved: '# Anatomy\n',
	});
	await t.keyboard.press('Enter');
	await t.frames();
	const afterEnter = { blocks: raw(), caret: caretText() };
	await t.keyboard.type('Body.');
	await t.frames();
	t.check('Enter at the end of the title goes into the line under it, and the text typed there is under the title', { ...afterEnter, saved: await t.save() }, {
		blocks: [{ type: 'heading', text: 'Anatomy' }, { type: 'paragraph', text: '' }],
		caret: { type: 'paragraph', text: '', offset: 0 },
		saved: '# Anatomy\n\nBody.\n',
	});

	// The text first: Enter in the empty title line, and the title stays.
	await t.load('');
	await t.frames();
	t.editor.focus();
	await t.keyboard.press('Enter');
	await t.keyboard.type('Text first.');
	await t.frames();
	t.check('Enter in the empty title line goes to the line under it, and the title line stays, empty and writing nothing', { blocks: raw(), placeholder: placeholder()?.word, saved: await t.save() }, {
		blocks: [{ type: 'heading', text: '' }, { type: 'paragraph', text: 'Text first.' }],
		placeholder: 'Title',
		saved: 'Text first.\n',
	});

	// Enter in the middle of a title.
	await t.load('');
	await t.frames();
	t.editor.focus();
	await t.keyboard.type('AnatomyBody');
	t.caret('AnatomyBody', 'start');
	for (let step = 0; step < 'Anatomy'.length; step++) {
		await t.keyboard.press('ArrowRight');
	}
	await t.keyboard.press('Enter');
	await t.frames();
	t.check('Enter in the middle of the title moves the text after the caret to the line under it', { blocks: raw(), caret: caretText() }, {
		blocks: [{ type: 'heading', text: 'Anatomy' }, { type: 'paragraph', text: 'Body' }],
		caret: { type: 'paragraph', text: 'Body', offset: 0 },
	});

	// Backspace at the start of the title line, and the title made text.
	await t.load('# Plan\n\nText.\n');
	await t.frames();
	t.caret('Plan', 'start');
	await t.keyboard.press('Backspace');
	await t.frames();
	t.check('Backspace at the start of the title line changes nothing', { blocks: raw(), saved: await t.save() }, {
		blocks: [{ type: 'heading', text: 'Plan' }, { type: 'paragraph', text: 'Text.' }],
		saved: '# Plan\n\nText.\n',
	});
	const toText: Parameters<typeof t.editor.updateBlock>[1] = { type: 'paragraph', props: {} };
	t.editor.updateBlock(t.editor.document[0], toText);
	await t.frames();
	const madeText = { blocks: raw(), saved: await t.save() };
	t.command('undo');
	await t.frames();
	t.check('the title made text stands under a new empty title line, and one undo gives the title back', { madeText, undone: raw() }, {
		madeText: { blocks: [{ type: 'heading', text: '' }, { type: 'paragraph', text: 'Plan' }, { type: 'paragraph', text: 'Text.' }], saved: 'Plan\n\nText.\n' },
		undone: [{ type: 'heading', text: 'Plan' }, { type: 'paragraph', text: 'Text.' }],
	});

	// A note that begins with a paragraph, as an agent may write it.
	await t.load('Text first.\n\nMore.\n');
	await t.frames();
	const opened = { blocks: raw(), placeholder: placeholder()?.word };
	t.caret('More.');
	await t.keyboard.type(' Again.');
	await t.frames();
	const typedBelow = await t.save();
	t.editor.setTextCursorPosition(t.editor.document[0], 'start');
	t.editor.focus();
	await t.keyboard.type('Plain');
	await t.frames();
	t.check('a note that begins with a paragraph shows an empty title line above it; text typed below leaves it without a title, and a title typed into it goes above the text', { opened, typedBelow, titled: await t.save() }, {
		opened: { blocks: [{ type: 'heading', text: '' }, { type: 'paragraph', text: 'Text first.' }, { type: 'paragraph', text: 'More.' }], placeholder: 'Title' },
		typedBelow: 'Text first.\n\nMore. Again.\n',
		titled: '# Plain\n\nText first.\n\nMore. Again.\n',
	});

	// A heading under an empty title line that Rich added, made by the user or written by another program.
	await t.load('One\n\nTwo\n');
	await t.frames();
	const toHeading: Parameters<typeof t.editor.updateBlock>[1] = { type: 'heading', props: { level: 2 } };
	t.editor.updateBlock(t.editor.document[1], toHeading);
	await t.frames();
	const madeHeading = { blocks: raw(), saved: await t.save() };
	await t.load('Body.\n');
	await t.frames();
	t.editor.insertBlocks([{ type: 'heading', props: { level: 1 }, content: 'Written' }] as Parameters<typeof t.editor.insertBlocks>[0], t.editor.document[0], 'before');
	await t.frames();
	t.check('an empty title line that Rich added gives way to a heading that comes to stand under it or above it', { madeHeading, written: raw() }, {
		madeHeading: { blocks: [{ type: 'heading', text: 'One' }, { type: 'paragraph', text: 'Two' }], saved: '## One\n\nTwo\n' },
		written: [{ type: 'heading', text: 'Written' }, { type: 'paragraph', text: 'Body.' }],
	});

	// A title emptied above a heading: the title line stays, empty, and writes `#`, so that the heading under it is no
	// title. An undo and a redo bring back what was, the heading made and the title emptied in steps of their own or in one.
	const titleAboveGoals = async (): Promise<void> => {
		await t.load('');
		await t.frames();
		t.editor.focus();
		await t.keyboard.type('Plan');
		await t.keyboard.press('Enter');
		await t.keyboard.type('Goals');
		await t.frames();
		t.history.ensure()?.stopCapturing();
	};
	await titleAboveGoals();
	t.editor.updateBlock(t.editor.document[1], toHeading);
	await t.frames();
	t.history.ensure()?.stopCapturing();
	t.caret('Plan', 'end');
	for (let step = 0; step < 'Plan'.length; step++) {
		await t.keyboard.press('Backspace');
	}
	await t.frames();
	const emptied = { blocks: raw(), saved: await t.save() };
	t.command('undo');
	await t.frames();
	const titleBack = raw();
	t.command('redo');
	await t.frames();
	const emptiedAgain = raw();
	t.editor.removeBlocks([t.editor.document[1]]);
	await t.frames();
	t.command('undo');
	await t.frames();
	const headingBack = { blocks: raw(), saved: await t.save() };
	await titleAboveGoals();
	const toEmpty: Parameters<typeof t.editor.updateBlock>[1] = { content: [] };
	t.editor.transact(() => {
		t.editor.updateBlock(t.editor.document[1], toHeading);
		t.editor.updateBlock(t.editor.document[0], toEmpty);
	});
	await t.frames();
	const inOneStep = raw();
	t.command('undo');
	await t.frames();
	t.command('redo');
	await t.frames();
	const oneStepAgain = { blocks: raw(), saved: await t.save() };
	const titleAndGoals = [{ type: 'heading', text: '' }, { type: 'heading', text: 'Goals' }];
	t.check('a title emptied above a heading stays an empty title line that writes `#`, and an undo or a redo brings back what was', { emptied, titleBack, emptiedAgain, headingBack, inOneStep, oneStepAgain }, {
		emptied: { blocks: titleAndGoals, saved: '#\n\n## Goals\n' },
		titleBack: [{ type: 'heading', text: 'Plan' }, { type: 'heading', text: 'Goals' }],
		emptiedAgain: titleAndGoals,
		headingBack: { blocks: titleAndGoals, saved: '#\n\n## Goals\n' },
		inOneStep: titleAndGoals,
		oneStepAgain: { blocks: titleAndGoals, saved: '#\n\n## Goals\n' },
	});

	// A note of only a title: the line under it takes a press below the title.
	await t.load('# Anatomy\n');
	await t.frames();
	const titleOnly = raw();
	// It opens at its end, the end of its title: a title begun on the card goes on there.
	const openedAt = caretText();
	const under = t.editor.domElement?.querySelectorAll<HTMLElement>('.bn-block-content')[1]?.getBoundingClientRect();
	if (!under) {
		throw new Error('The note has no line under its title.');
	}
	await t.mouse.click(under.left + 40, under.bottom - 2);
	await t.frames();
	const pressed = caretText();
	await t.keyboard.type('Body line');
	await t.frames();
	t.check('a note of only a title opens at the end of its title and has a line under it, where a press below the title puts the caret and the text goes under the title', { titleOnly, openedAt, pressed, saved: await t.save() }, {
		titleOnly: [{ type: 'heading', text: 'Anatomy' }, { type: 'paragraph', text: '' }],
		openedAt: { type: 'heading', text: 'Anatomy', offset: 7 },
		pressed: { type: 'paragraph', text: '', offset: 0 },
		saved: '# Anatomy\n\nBody line\n',
	});

	// A `#` of the file is the title line, kept as it is until it is changed.
	await t.load('#\n\nBody\n');
	await t.frames();
	const kept = { blocks: raw(), saved: await t.save() };
	t.editor.setTextCursorPosition(t.editor.document[0], 'start');
	t.editor.focus();
	await t.keyboard.type('T');
	await t.frames();
	t.check('a `#` of the file is the title line, which keeps its bytes until a title is typed into it', { kept, titled: await t.save() }, {
		kept: { blocks: [{ type: 'heading', text: '' }, { type: 'paragraph', text: 'Body' }], saved: '#\n\nBody\n' },
		titled: '# T\n\nBody\n',
	});

	// An empty heading of HTML is no `#`: it may hold what Rich cannot write, so it stays as it is.
	await t.load('<h2 id="intro"></h2>\n\nBody\n');
	await t.frames();
	t.check('an empty heading of HTML stays as it is, under an empty title line', { blocks: raw(), saved: await t.save() }, {
		blocks: [{ type: 'heading', text: '' }, { type: 'rawPassthrough' }, { type: 'paragraph', text: 'Body' }],
		saved: '<h2 id="intro"></h2>\n\nBody\n',
	});
}

/**
 * The parts of the test, by name. Each runs on a note of its own and records
 * its checks with `t.check`. Parts a to i of D110 join here.
 */
const PARTS: Record<string, (t: INoteFormatsTest) => Promise<void>> = {
	'0': testBed,
	c: schema,
	d: pastes,
	f: copies,
	e: keys,
	g: toggles,
	h: media,
	q: noteFiles,
	i: magnifiedResize,
	j: cardEditor,
	p: longNote,
	k: fixedBlocks,
	n: shape,
	r: fileBlocks,
	s: blockMenu,
	t: titleLine,
	u: comments,
	v: commentNote,
};

// As editor.tsx does before the first note is drawn.
installBaseHalfNoteToggleState();

async function run(name: string, mode: NoteFormatsMode): Promise<INoteFormatsPartResult> {
	const result: INoteFormatsPartResult = { checks: [], logs: [], milliseconds: 0 };
	const part = PARTS[name];
	if (!part) {
		result.error = `There is no part "${name}". The parts are ${Object.keys(PARTS).join(', ')}.`;
		return result;
	}
	// BlockNote keeps the fold of a toggle in localStorage; each part starts without one.
	localStorage.clear();
	const started = performance.now();
	let open: IOpenNote | undefined;
	try {
		open = await openNote(mode, result, part === blockMenu);
		await part(open.test);
	} catch (error) {
		result.error = error instanceof Error ? error.stack ?? error.message : String(error);
	} finally {
		open?.dispose();
	}
	result.milliseconds = Math.round(performance.now() - started);
	return result;
}

Object.assign(globalThis, {
	baseHalfFormats: { parts: Object.keys(PARTS), run },
});
