/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { type IBaseHalfBoardBuild, type IBaseHalfBoardEngine, buildBaseHalfBoard } from '../../../../platform/basehalfBoards/common/basehalfBoardEngine.js';
import type { IBaseHalfBoard, IBaseHalfBoardFileError } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { drawBaseHalfBoardPicture } from '../../../../platform/basehalfBoards/common/basehalfBoardPicture.js';
import { readBaseHalfBoard } from '../../../../platform/basehalfBoards/common/basehalfBoardReader.js';
import { baseHalfBoardReport } from '../../../../platform/basehalfBoards/common/basehalfBoardReport.js';
import type { IBaseHalfBoardSchematic } from '../../../../platform/basehalfBoards/common/basehalfBoardSchematic.js';
import { layOutBaseHalfBoardSchematic } from '../../../../platform/basehalfBoards/common/basehalfBoardSchematicLayout.js';
import type { IBaseHalfWorldSharedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldShared.js';
import { baseHalfWorldTextKey } from '../../worlds/common/basehalfWorldTextKey.js';
import { baseHalfBoardFrame } from './basehalfBoardLook.js';
import { type BaseHalfBoardBuildReply, type IBaseHalfBoardBuildRequest, type IBaseHalfBoardPartData, type IBaseHalfBoardPictureData, type IBaseHalfBoardSchematicReply, baseHalfBoardPartData } from './basehalfBoardWorkerProtocol.js';

/**
 * What the window's worker does with a build (docs/specs/boards.md, "The
 * card"): it reads the text of a board file, lays the board out, has its
 * copper drawn, checks it, and draws the picture of a card. The same text
 * gives the same copper, so it keeps what it built of the texts it was given
 * last. It keeps only what is the file's answer: a board whose copper was not
 * drawn because the time ran out is built again the next time it is asked
 * for. The worker's bundle takes this module in; it runs in a test with the
 * engine's libraries replaced.
 */

/** What was made of one text: the errors of its file, or the board as it was built, and its schematic once it was laid out. */
type Made =
	| { readonly errors: readonly IBaseHalfBoardFileError[]; readonly build?: undefined; readonly board?: undefined }
	| { readonly errors?: undefined; readonly board: IBaseHalfBoard; built?: { readonly build: IBaseHalfBoardBuild; readonly parts: readonly IBaseHalfBoardPartData[]; readonly ok: boolean; readonly routing: string | undefined }; schematic?: { readonly schematic: IBaseHalfBoardSchematic | undefined; readonly failure?: string } };

/** The texts whose boards are kept, each with the texts of the files it shares sizes with. The one built longest ago goes first. */
export const BASEHALF_BOARDS_KEPT = 6;

export class BaseHalfBoardBuilds {

	private readonly made = new Map<string, Made>();

	/** @param now The time now, in milliseconds from any start. */
	constructor(private readonly engine: IBaseHalfBoardEngine, private readonly now: () => number) { }

	private read(text: string, shared: IBaseHalfWorldSharedFiles | undefined): Made {
		const reading = readBaseHalfBoard(text, name => this.engine.footprint(name), shared);
		return reading.board ? { board: reading.board } : { errors: reading.errors };
	}

	private buildOf(made: Extract<Made, { board: IBaseHalfBoard }>): NonNullable<Extract<Made, { board: IBaseHalfBoard }>['built']> {
		if (!made.built) {
			const build = buildBaseHalfBoard(made.board, this.engine, { now: this.now });
			const report = baseHalfBoardReport(build);
			made.built = { build, parts: made.board.parts.map(baseHalfBoardPartData), ok: report.ok, routing: report.routing };
		}
		return made.built;
	}

	/** The schematic of a board, laid out once for its text (docs/specs/schematic.md, "Where it runs"): the layout is the file's answer, kept as the copper is. */
	private schematicOf(made: Extract<Made, { board: IBaseHalfBoard }>): { readonly schematic: IBaseHalfBoardSchematic | undefined; readonly failure?: string; readonly took: number } {
		if (made.schematic) {
			return { ...made.schematic, took: 0 };
		}
		const started = this.now();
		try {
			made.schematic = { schematic: layOutBaseHalfBoardSchematic(made.board) };
		} catch (error) {
			made.schematic = { schematic: undefined, failure: String((error as Error)?.message ?? error) };
		}
		return { ...made.schematic, took: this.now() - started };
	}

	/** Nothing is kept of a text any more: the engine failed at it in a way no file accounts for. */
	forget(text: string, shared?: IBaseHalfWorldSharedFiles): void {
		this.made.delete(baseHalfWorldTextKey(text, shared));
	}

	/**
	 * The copper of the board of a text, as it was built and is kept: nothing
	 * for a text that was not built, or whose copper was not drawn to the
	 * end. A run of the board in its view holds a net with a pour to its
	 * current by it (D191); nothing is built for it.
	 */
	kept(text: string, shared: IBaseHalfWorldSharedFiles | undefined): { readonly layout: IBaseHalfBoardBuild['layout']; readonly copper: IBaseHalfBoardBuild['copper'] } | undefined {
		const made = this.made.get(baseHalfWorldTextKey(text, shared));
		const build = made?.board ? made.built?.build : undefined;
		return build?.routing.finished ? { layout: build.layout, copper: build.copper } : undefined;
	}

	/**
	 * Answers a build, with what goes to the window without a copy. It fails
	 * only when the engine itself does. A build that asks for the schematic
	 * has it said through `early` once the board is read, before the copper
	 * is drawn (docs/specs/schematic.md, "Where it runs").
	 */
	build(request: IBaseHalfBoardBuildRequest, early?: (reply: IBaseHalfBoardSchematicReply) => void): { readonly reply: BaseHalfBoardBuildReply; readonly transfer: Transferable[] } {
		const started = this.now();
		// A board that shares sizes is another board when a shared size changed, though its own text is the same.
		const kept = baseHalfWorldTextKey(request.text, request.shared);
		let made = this.made.get(kept);
		// Taking it out and putting it back makes it the newest.
		this.made.delete(kept);
		made ??= this.read(request.text, request.shared);
		if (made.board && request.schematic) {
			const laid = this.schematicOf(made);
			early?.({ type: 'basehalf.board.schematic', id: request.id, schematic: laid.schematic, ...(laid.failure !== undefined ? { failure: laid.failure } : {}), took: laid.took });
		}
		const built = made.board ? this.buildOf(made) : undefined;
		// A board whose time ran out is no answer of the file's: the next one who asks has it built again. What was read of
		// it and its schematic are the file's, and stay.
		const holds = !built?.build.routing.late;
		if (!holds && made.board) {
			made.built = undefined;
		}
		this.made.set(kept, made);
		for (const text of this.made.keys()) {
			if (this.made.size <= BASEHALF_BOARDS_KEPT) {
				break;
			}
			this.made.delete(text);
		}
		if (!built) {
			return { reply: { type: 'basehalf.board.built', id: request.id, errors: made.errors, ok: false, unconnected: 0, findings: 0, routing: undefined, holds, board: undefined, picture: undefined, took: this.now() - started }, transfer: [] };
		}
		const board = built;
		const { layout, copper, check } = board.build;
		const transfer: Transferable[] = [];
		let picture: IBaseHalfBoardPictureData | undefined;
		if (request.picture) {
			// A board that is not right is pictured all the same.
			const drawn = drawBaseHalfBoardPicture(layout, copper, { width: request.picture.width, height: request.picture.height, side: request.picture.side, ground: !request.picture.clear });
			const frame = baseHalfBoardFrame(layout);
			picture = { width: drawn.width, height: drawn.height, pixels: drawn.pixels, frame: frame ? [frame.max[0] - frame.min[0], frame.max[1] - frame.min[1]] : [0, 0] };
			transfer.push(drawn.pixels.buffer);
		}
		const unconnected = check.nets.filter(net => !net.connected).length;
		return {
			reply: {
				type: 'basehalf.board.built', id: request.id, errors: undefined, ok: board.ok,
				unconnected,
				// A net that is not connected has a finding that says so, and one that could not be routed another that says why:
				// it is counted once, as a net (D188).
				findings: check.findings.filter(finding => finding.kind !== 'connected' && finding.kind !== 'routed').length,
				routing: board.routing,
				holds,
				board: request.board ? { layout, copper, check, parts: board.parts } : undefined,
				picture, took: this.now() - started
			},
			transfer
		};
	}
}
