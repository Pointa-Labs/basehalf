/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { Sequencer } from '../../../../base/common/async.js';
import { VSBuffer } from '../../../../base/common/buffer.js';
import { getErrorMessage } from '../../../../base/common/errors.js';
import { basename } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { localize } from '../../../../nls.js';
import { baseHalfWorldNumberText, checkBaseHalfWorldTyped, removeBaseHalfWorldObject } from '../../../../platform/basehalfWorlds/common/basehalfWorldEdits.js';
import { readBaseHalfWorld } from '../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import { IBaseHalfWorldSharedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldShared.js';
import { BaseHalfWorldMatrix } from '../common/basehalfWorldJoints.js';
import { moveBaseHalfWorldObject } from '../common/basehalfWorldPlaces.js';
import { BaseHalfWorldFileReads, baseHalfWorldFileText, baseHalfWorldPathFrom } from '../common/basehalfWorldUsedFiles.js';
import type { BaseHalfWorldView } from './basehalfWorldView.js';
import { BaseHalfWorldNumberWritten } from './basehalfWorldViewNumbers.js';

/** The mark of the byte order, which a file may begin with and which is no part of its text. */
const BYTE_ORDER_MARK = String.fromCharCode(0xFEFF);

/** What a change makes of the text of a file: the next text, or why nothing is written, in words. */
type Changed = { readonly next: string; readonly problem?: undefined } | { readonly problem: string; readonly next?: undefined };
/** A change of a file, from its text and the files it shares sizes with as they are when the change is made. */
type Change = (text: string, shared: IBaseHalfWorldSharedFiles | undefined) => Changed | Promise<Changed>;

/**
 * The changes a hand makes in the world view, written into the files
 * (docs/specs/worlds.md, "Changing a world by hand"). Each reads its file as
 * it is now, changes one value of the text, and hands the new text to Card
 * Detail, which changes the file in place as one step of the canvas's undo.
 * The view then builds from the file, as after any change of it: nothing of
 * a change is kept here. A file is read with the files it shares sizes with
 * as they are at that moment ("Sizes that files share").
 *
 * A part of the world view: it reaches the view's files, its host, and its
 * other parts through `view`.
 */
export class BaseHalfWorldViewWriting {

	/** One change after another: each reads what the one before it wrote. */
	private readonly changes = new Sequencer();

	constructor(private readonly view: BaseHalfWorldView) { }

	/**
	 * Writes what was typed for a number of a file, after it was checked.
	 * `sharedWith` is given for a parameter of a file that the world shares
	 * sizes with: the world file, which must still read as a world with what
	 * was typed.
	 */
	async typed(resource: URI, place: string, typed: string, label: string, sharedWith?: URI): Promise<BaseHalfWorldNumberWritten> {
		let written = '';
		const problem = await this.change(resource, label, async (text, shared) => {
			const refused = sharedWith ? await this.refusedBy(sharedWith, resource) : undefined;
			const check = checkBaseHalfWorldTyped(text, place, typed, { shared, ...(refused ? { refused } : {}) });
			if (check.problem !== undefined) {
				return { problem: check.problem };
			}
			written = typeof check.value === 'number' ? baseHalfWorldNumberText(check.value) : check.value;
			return { next: check.text };
		});
		return problem !== undefined ? { problem } : { written };
	}

	/**
	 * What a world would be refused for with another text of a file it
	 * shares sizes with, in the reader's words, or nothing: for a world that
	 * reads as it is, and would not read with that text. A world that cannot
	 * be read, or is refused already, refuses nothing.
	 */
	private async refusedBy(world: URI, shared: URI): Promise<((next: string) => string | undefined) | undefined> {
		let text: string;
		try {
			text = baseHalfWorldFileText((await this.view.fileService.readFile(world)).value.toString());
		} catch {
			return undefined;
		}
		const files = await new BaseHalfWorldFileReads(this.view.fileService, world).shared(text, world.path);
		if (!files || readBaseHalfWorld(text, { shared: files }).errors) {
			return undefined;
		}
		// The shared file as the world's reader names it: by its path from the folder of the world.
		const name = baseHalfWorldPathFrom(world.path, shared.path);
		return next => readBaseHalfWorld(text, { shared: { path: files.path, texts: new Map([...files.texts, [name, next]]) } }).errors?.[0]?.message;
	}

	/**
	 * Writes where objects of the world stand after the handle moved or turned
	 * them in it, as one step: the numbers of each one's `at` and `rotate` that
	 * change. Answers why nothing was written, or nothing.
	 */
	placed(resource: URI, objects: readonly string[], change: BaseHalfWorldMatrix, turned: boolean): Promise<string | undefined> {
		const label = objects.length > 1
			? turned ? localize('basehalf.world.turnObjectsStep', "Turn {0} objects", objects.length) : localize('basehalf.world.moveObjectsStep', "Move {0} objects", objects.length)
			: turned ? localize('basehalf.world.turnStep', "Turn {0}", objects[0]) : localize('basehalf.world.moveStep', "Move {0}", objects[0]);
		return this.change(resource, label, (text, shared) => {
			const world = readBaseHalfWorld(text, { shared }).world;
			let next = text;
			for (const name of objects) {
				// The places of the other objects in the file stay as they are: only numbers change.
				const found = world?.objects.find(candidate => candidate.name === name);
				const changed = found && moveBaseHalfWorldObject(next, found, change);
				if (changed === undefined) {
					return { problem: this.gone(resource, name) };
				}
				next = changed;
			}
			return { next };
		});
	}

	/** Takes objects out of the world's file, as one step. Answers why nothing was, or nothing. */
	removed(resource: URI, objects: readonly string[]): Promise<string | undefined> {
		const label = objects.length > 1 ? localize('basehalf.world.removeObjectsStep', "Remove {0} objects", objects.length) : localize('basehalf.world.removeStep', "Remove {0}", objects[0]);
		return this.change(resource, label, (text, shared) => {
			const all = readBaseHalfWorld(text, { shared }).world?.objects ?? [];
			const missing = objects.find(name => !all.some(candidate => candidate.name === name));
			let next: string | undefined = missing === undefined ? text : undefined;
			// From the last in the file to the first, so that those before one stay where they are.
			for (const found of all.filter(candidate => objects.includes(candidate.name)).reverse()) {
				next = next !== undefined ? removeBaseHalfWorldObject(next, found.path) : undefined;
			}
			return next !== undefined ? { next } : { problem: this.gone(resource, missing ?? objects[0]) };
		});
	}

	private gone(resource: URI, object: string): string {
		return localize('basehalf.world.objectGone', "'{0}' has no object {1} any more.", basename(resource), object);
	}

	/** Changes a file as one step of undo. Answers why it was not changed, in words, or nothing when it was or needed no change. */
	private change(resource: URI, label: string, change: Change): Promise<string | undefined> {
		return this.changes.queue(async () => {
			let raw: string;
			try {
				raw = (await this.view.fileService.readFile(resource)).value.toString();
			} catch (error) {
				return localize('basehalf.world.cannotRead', "'{0}' can't be read: {1}", basename(resource), getErrorMessage(error));
			}
			const mark = raw.startsWith(BYTE_ORDER_MARK) ? BYTE_ORDER_MARK : '';
			const text = raw.slice(mark.length);
			// The file is read with the files it shares sizes with, as they are now.
			const shared = await new BaseHalfWorldFileReads(this.view.fileService, resource).shared(text, resource.path);
			const result = await change(text, shared);
			if (result.problem !== undefined) {
				return result.problem;
			}
			if (result.next === text) {
				return undefined;
			}
			try {
				await this.view.host.changeFiles([{ resource, contents: VSBuffer.fromString(mark + result.next) }], label);
			} catch (error) {
				// A file with changes that are not saved in an editor is refused, in words.
				return getErrorMessage(error);
			}
			this.view.wrote();
			return undefined;
		});
	}
}
