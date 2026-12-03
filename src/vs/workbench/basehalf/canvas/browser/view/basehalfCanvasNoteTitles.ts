/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { MessageType } from '../../../../../base/browser/ui/inputbox/inputBox.js';
import { mainWindow } from '../../../../../base/browser/window.js';
import { RunOnceScheduler, timeout } from '../../../../../base/common/async.js';
import { bufferToStream, readableToBuffer, VSBuffer } from '../../../../../base/common/buffer.js';
import { CancellationToken } from '../../../../../base/common/cancellation.js';
import { basename, dirname, joinPath, relativePath } from '../../../../../base/common/resources.js';
import { consumeStream } from '../../../../../base/common/stream.js';
import { hasKey } from '../../../../../base/common/types.js';
import { URI } from '../../../../../base/common/uri.js';
import { generateUuid } from '../../../../../base/common/uuid.js';
import { localize } from '../../../../../nls.js';
import { FileChangeType } from '../../../../../platform/files/common/files.js';
import { INotificationService } from '../../../../../platform/notification/common/notification.js';
import { IWorkspaceUndoRedoElement, UndoRedoElementType, UndoRedoGroup } from '../../../../../platform/undoRedo/common/undoRedo.js';
import { ITextFileContent, TextFileEditorModelState } from '../../../../services/textfile/common/textfiles.js';
import { baseHalfMarkdownRichDocumentKey } from '../../../markdown/common/basehalfMarkdownRichLiveDocument.js';
import { baseHalfNoteTitle, baseHalfNoteTitleName, baseHalfNoteTitleNameNumbered, BaseHalfNoteTitleSteps } from '../../../markdown/common/basehalfNoteTitle.js';
import { baseHalfUserFacingErrorMessage } from '../../../workspace/common/basehalfPlainFailureReason.js';
import { baseHalfNoteFileName, baseHalfNoteNameExtension, isBaseHalfMarkdownResource } from '../../../workspace/common/basehalfItems.js';
import type { BaseHalfCanvasWorkbenchContribution } from '../basehalfCanvasWorkbench.contribution.js';

/** A note that an editor of BaseHalf took up, and the title it had then. */
interface IBaseHalfNoteTitleEdit {
	readonly resource: URI;
	/** The text the edit began with, as {@link titleBefore} says. Undo of a new title puts its title back. */
	textBefore: string;
	/**
	 * The title the edit began with, `undefined` for a note that had no title. A title another program writes
	 * into the note becomes it once an editor takes that title up.
	 */
	titleBefore: string | undefined;
	/** The title of the text an editor of BaseHalf last saved for the note in this edit; at first, the title it began with. */
	titleSaved: string | undefined;
	/**
	 * A title another program wrote since the last save of an editor, with the etag of the text that brought it.
	 * The next save tells what the editor did with it: took it up, or kept its own text.
	 */
	written?: { readonly title: string | undefined; readonly etag: string };
}

/** How long a note has to be let go before its file takes the title's name. */
const SETTLE_DELAY = 180;
/** How long an undo of a title waits for what an editor of the note still holds. */
const FLUSH_WAIT = 2_000;
/** How many numbers are tried for a name that is taken. */
const TAKEN_NAME_TRIES = 99;

/**
 * A note's title names its file (docs/specs/note-title.md): when an edit of
 * a note has ended and the edit changed the note's title, the file takes the
 * name of the title.
 *
 * An edit is the time an editor of BaseHalf holds the note: the editor on its
 * card, or Card Detail. The file is renamed once no editor holds the note,
 * no name is being typed for it, and no pointer is down, so that the rename
 * never takes a file from under what the user does next with its card.
 *
 * A part of the canvas view (README.md in this folder): it keeps its own state,
 * and reaches the state the view shares and the other parts through `view`.
 */
export class BaseHalfCanvasNoteTitles {
	private readonly edits = new Map<string, IBaseHalfNoteTitleEdit>();
	private readonly settle = this.view.register(new RunOnceScheduler(() => void this.followSettledEdits(), SETTLE_DELAY));
	/** The note Card Detail shows, by its comparison key. */
	private detailKey: string | undefined;
	private following = false;
	private pointerDown = false;
	private listening = false;

	constructor(private readonly view: BaseHalfCanvasWorkbenchContribution) { }

	/** An editor took the note up, with `text` as the note's text at that moment. */
	noteTakenUp(resource: URI, text: string): void {
		if (!isBaseHalfMarkdownResource(resource)) {
			return;
		}
		this.listen();
		const key = this.key(resource);
		// An edit that goes on in another editor, as from the card into Card
		// Detail, began with the title the first editor found.
		if (!this.edits.has(key)) {
			const title = baseHalfNoteTitle(text);
			this.edits.set(key, { resource, textBefore: text, titleBefore: title, titleSaved: title });
		}
	}

	/** An editor let a note go. */
	noteLetGo(): void {
		if (this.edits.size > 0) {
			this.settle.schedule();
		}
	}

	/** Card Detail opened, closed, or shows another item. */
	cardDetailChanged(): void {
		const detail = this.view.canvasNavigationService.state.cardDetail;
		const resource = detail && isBaseHalfMarkdownResource(detail.resource) ? detail.resource : undefined;
		const key = resource ? this.key(resource) : undefined;
		if (key === this.detailKey) {
			return;
		}
		const left = this.detailKey !== undefined;
		this.detailKey = key;
		if (left) {
			this.noteLetGo();
		}
		if (resource && key && !this.edits.has(key)) {
			void this.readNote(resource).then(note => {
				if (note !== undefined && this.detailKey === key) {
					this.noteTakenUp(resource, note.value);
				}
			});
		}
	}

	private key(resource: URI): string {
		return this.view.uriIdentityService.extUri.getComparisonKey(resource);
	}

	/** A note's text as its editors read it: in the encoding the settings give for it, or the one the window holds for its text. */
	private async readNote(resource: URI): Promise<ITextFileContent | undefined> {
		const encoding = this.view.textFileService.files.get(resource)?.getEncoding();
		try {
			return await this.view.textFileService.read(resource, { acceptTextOnly: true, ...(encoding ? { encoding } : {}) });
		} catch {
			// Moved or removed.
			return undefined;
		}
	}

	private listen(): void {
		if (this.listening) {
			return;
		}
		this.listening = true;
		this.view.register(this.view.addDisposableListener(mainWindow, 'pointerdown', () => { this.pointerDown = true; }, true));
		for (const type of ['pointerup', 'pointercancel'] as const) {
			this.view.register(this.view.addDisposableListener(mainWindow, type, () => {
				this.pointerDown = false;
				this.noteLetGo();
			}, true));
		}
		// Every editor of BaseHalf writes a note by saving its text model: such a save is the user's.
		this.view.register(this.view.textFileService.files.onDidSave(event => {
			const edit = this.edits.get(this.key(event.model.resource));
			const text = event.model.textEditorModel?.getValue();
			if (!edit || text === undefined) {
				return;
			}
			const title = baseHalfNoteTitle(text);
			const written = edit.written;
			edit.written = undefined;
			// A text read as another program's that was this save's own, seen before the save said so, was the user's.
			if (written && written.etag !== event.stat.etag && title === written.title) {
				// The editor took up the other program's title: the edit begins with it. An editor that kept its own
				// text over it (Keep my edits) leaves the edit's title as it was.
				edit.titleBefore = title;
				edit.textBefore = text;
			}
			edit.titleSaved = title;
		}));
		this.view.register(this.view.fileService.onDidFilesChange(event => {
			for (const [key, edit] of this.edits) {
				if (event.contains(edit.resource, FileChangeType.ADDED, FileChangeType.UPDATED)) {
					void this.fileChanged(key, edit);
				}
			}
		}));
	}

	/**
	 * A change of the note's file that brings a title no editor of BaseHalf saved was another program's: noted, for
	 * the next save to settle. A change seen while an editor's save is under way is that save's.
	 */
	private async fileChanged(key: string, edit: IBaseHalfNoteTitleEdit): Promise<void> {
		const saving = () => {
			const model = this.view.textFileService.files.get(edit.resource);
			return !!model && (model.isDirty() || model.hasState(TextFileEditorModelState.PENDING_SAVE));
		};
		if (saving()) {
			return;
		}
		const note = await this.readNote(edit.resource);
		if (!note || this.edits.get(key) !== edit || saving()) {
			return;
		}
		const title = baseHalfNoteTitle(note.value);
		edit.written = title === edit.titleSaved ? undefined : { title, etag: note.etag };
	}

	private isHeld(key: string): boolean {
		return key === this.detailKey || this.view.activeCanvasNoteEditor?.resourceKey === key;
	}

	private async followSettledEdits(): Promise<void> {
		// A press that began on a card may become a drag of it: its file keeps its name until the press ends.
		if (this.following || this.pointerDown) {
			this.settle.schedule();
			return;
		}
		this.following = true;
		try {
			for (const [key, edit] of [...this.edits]) {
				if (this.isHeld(key)) {
					continue;
				}
				this.edits.delete(key);
				try {
					await this.follow(edit);
				} catch (error) {
					this.view.reportCanvasMutationError(error);
				}
			}
		} finally {
			this.following = false;
		}
	}

	/** Gives the note's file the name of its title, when the edit changed the title. */
	private async follow(edit: IBaseHalfNoteTitleEdit): Promise<void> {
		const resource = edit.resource;
		const extUri = this.view.uriIdentityService.extUri;
		// A name that the user is typing for the note is the name it gets.
		const renaming = this.view.inlineEdit;
		if (renaming?.kind === 'rename' && extUri.isEqual(renaming.resource, resource)) {
			return;
		}
		// The title another program wrote, which no editor has saved over since, is not the user's.
		if (edit.written) {
			return;
		}
		const note = await this.readNote(resource);
		if (!note) {
			return;
		}
		const title = baseHalfNoteTitle(note.value);
		if (title === undefined || title === edit.titleBefore) {
			return;
		}
		const fileName = basename(resource);
		const extension = baseHalfNoteNameExtension(fileName);
		const titleName = baseHalfNoteTitleName(title);
		if (!extension || !titleName) {
			return;
		}
		const parent = dirname(resource);
		let name: string | undefined;
		for (let count = 1; count <= TAKEN_NAME_TRIES && name === undefined; count++) {
			const candidate = baseHalfNoteFileName(count === 1 ? titleName : baseHalfNoteTitleNameNumbered(titleName, count), extension);
			if (candidate === fileName) {
				return;
			}
			if (!await this.view.pathService.hasValidBasename(parent, candidate)) {
				// A name the file system does not take: the note keeps its name.
				return;
			}
			const problem = await this.view.creation.validateCanvasEntryName(parent, candidate, resource);
			if (problem?.type !== MessageType.ERROR) {
				name = candidate;
			}
		}
		if (name === undefined || this.isHeld(this.key(resource)) || this.view.inlineEdit?.kind === 'rename') {
			return;
		}
		const target = joinPath(parent, name);
		const group = new UndoRedoGroup();
		await this.view.workingCopyFileService.move([{ file: { source: resource, target }, overwrite: false }], CancellationToken.None, { undoRedoGroupId: group.id });
		const steps = new BaseHalfNoteTitleSteps(edit.textBefore, note.value);
		this.view.undoRedoService.pushElement(new BaseHalfNoteTitleStep(
			localize('basehalf.canvas.noteTitle.undo', "Rename {0} to {1}", fileName, name),
			this.view.creation.confirmExplorerUndo(),
			undo => undo ? this.applyTitle(target, resource, steps, true) : this.applyTitle(resource, target, steps, false)
		), group, this.view.canvasUndoRedoSource);
		this.view.requestRender();
	}

	/**
	 * Undo or redo of a new title: the title in the note, the note's name, and
	 * with the name the lists that hold it. Returns whether it was done. A note
	 * that is not as the step left it, or that could lose words of its text,
	 * stays as it is, and the user hears why.
	 */
	private async applyTitle(source: URI, target: URI, steps: BaseHalfNoteTitleSteps, undo: boolean): Promise<boolean> {
		const refuse = (message: string) => {
			this.view.instantiationService.invokeFunction(accessor => accessor.get(INotificationService).info(message));
			return false;
		};
		const changedMeanwhile = () => refuse(undo
			? localize('basehalf.canvas.noteTitle.changedUndo', "'{0}' changed meanwhile. Undo did not change it.", basename(source))
			: localize('basehalf.canvas.noteTitle.changedRedo', "'{0}' changed meanwhile. Redo did not change it.", basename(source)));
		try {
			if (!await this.saveNote(source)) {
				return changedMeanwhile();
			}
			if (!await this.view.fileService.exists(source)) {
				return refuse(localize('basehalf.canvas.noteTitle.notThere', "'{0}' is not there any more.", basename(source)));
			}
			const file = await this.view.fileService.readFile(source);
			const note = await this.readNote(source);
			// A file that does not read as text, or that would not be written as it is, is not the note the step left.
			if (note?.etag !== file.etag || !file.value.equals(await this.bytesOf(source, note.value, note.encoding))) {
				return changedMeanwhile();
			}
			const step = steps.next(note.value, undo);
			if (hasKey(step, { refused: true })) {
				return step.refused === 'changed' ? changedMeanwhile() : refuse(undo
					? localize('basehalf.canvas.noteTitle.wordsUndo', "Words may have moved between the title and the text of '{0}'. Undo did not change it.", basename(source))
					: localize('basehalf.canvas.noteTitle.wordsRedo', "Words may have moved between the title and the text of '{0}'. Redo did not change it.", basename(source)));
			}
			const bytes = await this.bytesOf(source, step.text, note.encoding);
			// Read in another encoding by now, which does not have the characters of the title.
			if (await this.textOf(source, bytes, note.encoding) !== step.text) {
				return changedMeanwhile();
			}
			if (!this.view.uriIdentityService.extUri.isEqual(source, target) && await this.view.fileService.exists(target)) {
				return refuse(undo
					? localize('basehalf.canvas.noteTitle.takenUndo', "'{0}' is there again. Undo did not replace it.", basename(target))
					: localize('basehalf.canvas.noteTitle.takenRedo', "'{0}' is there again. Redo did not replace it.", basename(target)));
			}
			const written = await this.view.fileService.writeFile(source, bytes, { etag: file.etag, mtime: file.mtime });
			try {
				await this.view.workingCopyFileService.move([{ file: { source, target }, overwrite: false }], CancellationToken.None, { isUndoing: undo });
			} catch (error) {
				// The title and the name change together or not at all.
				await this.view.fileService.writeFile(source, file.value, { etag: written.etag, mtime: written.mtime });
				throw error;
			}
			steps.done(note.value, step.text);
			return true;
		} catch (error) {
			this.view.logService.warn(`[BaseHalf] could not ${undo ? 'undo' : 'redo'} the title of ${source.toString()}`, error);
			return refuse(baseHalfUserFacingErrorMessage(error));
		}
	}

	private async bytesOf(resource: URI, text: string, encoding: string): Promise<VSBuffer> {
		const encoded = await this.view.textFileService.getEncodedReadable(resource, text, { encoding });
		return encoded instanceof VSBuffer ? encoded : readableToBuffer(encoded);
	}

	private async textOf(resource: URI, bytes: VSBuffer, encoding: string): Promise<string> {
		return consumeStream(await this.view.textFileService.getDecodedStream(resource, bufferToStream(bytes), { encoding }), parts => parts.join(''));
	}

	/** Saves what the editors of a note still hold of it. */
	private async saveNote(resource: URI): Promise<boolean> {
		const workspaceFolder = this.view.workspaceContextService.getWorkspaceFolder(resource)?.uri;
		const path = workspaceFolder && relativePath(workspaceFolder, resource);
		const keys = [...(workspaceFolder && path ? [baseHalfMarkdownRichDocumentKey(workspaceFolder, path)] : []), resource.toString()];
		const flushed = Promise.all(keys.map(key => this.view.editorFlushService.flushDocument(key, { rejectOnError: true }))).then(results => results.every(Boolean), () => false);
		if (!await Promise.race([flushed, timeout(FLUSH_WAIT).then(() => false)])) {
			return false;
		}
		return !this.view.textFileService.isDirty(resource) || !!await this.view.textFileService.save(resource);
	}
}

/**
 * A new title as one step of the canvas's undo. It lies in no undo stack of
 * the note's own text, so that words typed afterwards do not keep it from
 * being undone.
 */
class BaseHalfNoteTitleStep implements IWorkspaceUndoRedoElement {
	readonly type = UndoRedoElementType.Workspace;
	readonly code = 'basehalf.canvas.noteTitle';
	readonly resources: readonly URI[] = [URI.from({ scheme: 'basehalf-note-title', path: `/${generateUuid()}` })];
	private state: 'done' | 'undone' | 'over' = 'done';

	constructor(
		readonly label: string,
		readonly confirmBeforeUndo: boolean,
		private readonly apply: (undo: boolean) => Promise<boolean>
	) { }

	async undo(): Promise<void> {
		if (this.state === 'done') {
			this.state = await this.apply(true) ? 'undone' : 'over';
		}
	}

	async redo(): Promise<void> {
		if (this.state === 'undone') {
			this.state = await this.apply(false) ? 'done' : 'over';
		}
	}
}
