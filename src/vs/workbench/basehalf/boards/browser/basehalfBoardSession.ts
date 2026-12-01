/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { RunOnceScheduler } from '../../../../base/common/async.js';
import { Emitter, Event } from '../../../../base/common/event.js';
import { getErrorMessage } from '../../../../base/common/errors.js';
import { Disposable, DisposableMap, IReference } from '../../../../base/common/lifecycle.js';
import { dirname, isEqual, resolvePath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { localize } from '../../../../nls.js';
import { readBaseHalfBoardFirmwareNamed } from '../../../../platform/basehalfBoards/common/basehalfBoardFirmware.js';
import { IBaseHalfBoardFileError } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { IBaseHalfBoardRunnerFinding } from '../../../../platform/basehalfBoards/common/basehalfBoardRun.js';
import { BaseHalfBoardNetlistFile } from '../../../../platform/basehalfBoards/common/basehalfBoardRunFiles.js';
import { IBaseHalfBoardSchematic } from '../../../../platform/basehalfBoards/common/basehalfBoardSchematic.js';
import { IBaseHalfWorldSharedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldShared.js';
import { FileOperationResult, IFileService, toFileOperationResult } from '../../../../platform/files/common/files.js';
import { InstantiationType, registerSingleton } from '../../../../platform/instantiation/common/extensions.js';
import { createDecorator, IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { ILogService } from '../../../../platform/log/common/log.js';
import { addBaseHalfBoardSerial, IBaseHalfBoardSerialLine } from '../../worlds/common/basehalfRunText.js';
import { BaseHalfWorldFileReads, baseHalfWorldReadVersion, IBaseHalfWorldUsedFileRead } from '../../worlds/common/basehalfWorldUsedFiles.js';
import { baseHalfBoardApplyDisplay, IBaseHalfBoardShownDisplay } from '../common/basehalfBoardDisplays.js';
import { baseHalfBoardRunnable, baseHalfBoardRunProblems, baseHalfBoardRunUnknownLines } from '../common/basehalfBoardRunState.js';
import { baseHalfBoardProblems, IBaseHalfBoardProblem, IBaseHalfBoardSelection, keepBaseHalfBoardSelection } from '../common/basehalfBoardViewState.js';
import { BaseHalfBoardRunFrame, BaseHalfBoardRunStarted, IBaseHalfBoardBuiltData, IBaseHalfBoardRunNetData, IBaseHalfBoardRunPartData, IBaseHalfBoardRunUnknownData } from '../common/basehalfBoardWorkerProtocol.js';
import { baseHalfBoardFileText, baseHalfBoardVersion } from '../common/basehalfBoards.js';
import { IBaseHalfBoardBuilt, IBaseHalfBoardEngineService, IBaseHalfBoardRun } from './basehalfBoardEngineService.js';

/**
 * One board file open in Card Detail (docs/specs/schematic.md, "The
 * projection"): what its Board and its Schematic projections show alike.
 * It follows the file and the files it shares sizes with, builds the board
 * and lays out its schematic through the engine's worker, keeps the one
 * selection of both views and the ring of the strip, and runs the board once
 * (docs/specs/board-running.md, "A run in the board view"): the run goes on
 * while either view shows, and ends when neither does.
 */

/** How long the session waits for more changes of a file before it reads it again. */
const FILE_CHANGE_DELAY_MS = 100;
/**
 * A firmware file is what a compiler wrote: a larger one is not read. A UF2 file of an RP2040 takes two of its bytes for
 * each of its flash's 16 MB at most (D208).
 */
const FIRMWARE_MAX_BYTES = 32 * 1024 * 1024;
/** A netlist file is text that a synthesizer wrote: a larger one is not read. */
const NETLIST_MAX_BYTES = 16 * 1024 * 1024;

/** What takes the place of the board, or stands with it. */
export type BaseHalfBoardSessionState = 'building' | 'built' | 'fileErrors' | 'failed' | 'missing';

/**
 * Where a run stands: no run is wanted; one is wanted and has not begun, or
 * cannot begin until a file changes; the board runs; or it has no power.
 */
export type BaseHalfBoardRunState = 'off' | 'waiting' | 'running' | 'no power';

/** What changed of a session, which its views draw again. */
export interface IBaseHalfBoardSessionChange {
	/** A build ended: a board, the errors of its file, a failure, or a file that cannot be read. */
	readonly built?: boolean;
	/** A build began, or ended. */
	readonly building?: boolean;
	readonly schematic?: boolean;
	readonly selection?: boolean;
	/** The ring, or the lines of the strip. */
	readonly strip?: boolean;
	/** The run began, stopped, or stands otherwise. */
	readonly run?: boolean;
	/** A frame of the run: its time, lights, serial text, and the states of its nets and parts. */
	readonly frame?: boolean;
	/** What a running board sent. */
	readonly serial?: boolean;
	/** The button that is held down. */
	readonly pressed?: boolean;
}

export class BaseHalfBoardSession extends Disposable {

	private readonly _onDidChange = this._register(new Emitter<IBaseHalfBoardSessionChange>());
	readonly onDidChange: Event<IBaseHalfBoardSessionChange> = this._onDidChange.event;

	/** The key the engine knows the builds of this session by. */
	private readonly engineKey: string;
	private opened = false;
	private loads = 0;
	/** The version of the file, and of the files it shares sizes with, that is shown or was last tried. */
	private shownVersion: string | undefined;
	private sharedFiles: readonly URI[] = [];
	private readonly sharedWatches = this._register(new DisposableMap<string>());
	private disposed = false;
	private readonly loaded: Promise<void>;
	private resolveLoaded!: () => void;
	private readonly schematicShown: Promise<void>;
	private resolveSchematicShown!: () => void;

	state: BaseHalfBoardSessionState = 'building';
	/** The board of the last build. */
	board: IBaseHalfBoardBuiltData | undefined;
	routing: string | undefined;
	fileErrors: readonly IBaseHalfBoardFileError[] | undefined;
	/** The words of a file that cannot be read. */
	missing: string | undefined;
	engineFailure: string | undefined;
	/** Whether a build is under way. */
	building = false;
	builds = 0;
	/** The schematic of the board in view, laid out by the worker before its copper. */
	schematic: IBaseHalfBoardSchematic | undefined;
	schematicFailure: string | undefined;
	/** How long the worker took to lay the schematic out, in milliseconds: 0 for one it had laid out before. */
	schematicTook: number | undefined;
	/** The lines of the check. */
	problems: readonly IBaseHalfBoardProblem[] = [];
	/** The one selection of the board's views. */
	selection: IBaseHalfBoardSelection | undefined;
	/** The line of the strip whose place has the ring. */
	ring: IBaseHalfBoardProblem | undefined;

	/** The text of the board file that the board in view was built from: what a run runs. */
	private builtText: string | undefined;
	private builtShared: IBaseHalfWorldSharedFiles | undefined;
	/** Whether the board is to run: from Run until Stop, through every change of its files. */
	runWanted = false;
	/** Whether Run was ever pressed for the board: until then nothing is said of a run. */
	runAsked = false;
	runState: BaseHalfBoardRunState = 'off';
	/** The board's time and how far it is behind, while it runs. */
	runTime: { readonly time: number; readonly behind: number } | undefined;
	private run: IBaseHalfBoardRun | undefined;
	private runStarts = 0;
	/** The part of the microcontroller that runs: nothing for a board that runs logic alone. */
	private runChip: string | undefined;
	readonly lights = new Map<string, number>();
	/** What each display of the board shows while it runs, by its part (D207). */
	readonly displays = new Map<string, IBaseHalfBoardShownDisplay>();
	/** The button the pointer holds down. */
	pressed: string | undefined;
	private runFindings: IBaseHalfBoardRunnerFinding[] = [];
	runProblems: readonly IBaseHalfBoardProblem[] = [];
	/** What the run says that is no finding: the logic parts whose outputs are not known. */
	runNotes: readonly IBaseHalfBoardProblem[] = [];
	runUnknown: readonly IBaseHalfBoardRunUnknownData[] = [];
	/** Whether a run ever said what is not known, which a check of the window reads from then on. */
	runUnknownTold = false;
	/** Why a run cannot begin, or ended by itself. */
	runLine: string | undefined;
	serial: readonly IBaseHalfBoardSerialLine[] = [];
	/** The states of the nets and of the parts of a running board, as the worker told them (D194). */
	readonly nets = new Map<string, IBaseHalfBoardRunNetData>();
	readonly parts = new Map<string, IBaseHalfBoardRunPartData>();
	private runFiles: readonly URI[] = [];
	private readonly runFileWatches = this._register(new DisposableMap<string>());
	private readonly runFileChanged = this._register(new RunOnceScheduler(() => this.startRunAgain(), FILE_CHANGE_DELAY_MS));
	private readonly fileChanged = this._register(new RunOnceScheduler(() => void this.load(), FILE_CHANGE_DELAY_MS));

	/** The views that show the session, and which of them are shown. */
	private readonly views = new Set<object>();
	private readonly shown = new Set<object>();

	constructor(
		readonly resource: URI,
		readonly path: string,
		@IFileService private readonly fileService: IFileService,
		@IBaseHalfBoardEngineService private readonly engineService: IBaseHalfBoardEngineService,
		@ILogService private readonly logService: ILogService
	) {
		super();
		this.engineKey = `view:${resource.toString()}`;
		this.loaded = new Promise(resolve => this.resolveLoaded = resolve);
		this.schematicShown = new Promise(resolve => this.resolveSchematicShown = resolve);
		this._register(this.fileService.watch(resource));
		// The files the board shares sizes with are followed as its own: one that changes, appears, or goes builds the board again.
		this._register(this.fileService.onDidFilesChange(event => {
			if (event.contains(resource) || this.sharedFiles.some(file => event.contains(file))) {
				this.fileChanged.schedule();
			}
			if (this.runFiles.some(file => event.contains(file))) {
				this.runFileChanged.schedule();
			}
		}));
		this._register(this.fileService.onDidRunOperation(event => {
			const touches = (file: URI) => isEqual(event.resource, file) || (event.target && isEqual(event.target.resource, file));
			if ([resource, ...this.sharedFiles].some(touches)) {
				this.fileChanged.schedule();
			}
			if (this.runFiles.some(touches)) {
				this.runFileChanged.schedule();
			}
		}));
	}

	override dispose(): void {
		this.disposed = true;
		this.runWanted = false;
		this.dropRun();
		this.engineService.forget(this.engineKey);
		this.resolveLoaded();
		this.resolveSchematicShown();
		super.dispose();
	}

	private fire(change: IBaseHalfBoardSessionChange): void {
		if (!this.disposed) {
			this._onDidChange.fire(change);
		}
	}

	/** Reads and builds the board the first time it is asked; resolves when the first build has ended, however it ended. */
	whenLoaded(): Promise<void> {
		if (!this.opened) {
			this.opened = true;
			void this.load();
		}
		return this.loaded;
	}

	/** Resolves when the first schematic is there, or there will be none: an error of the file, a failure. */
	whenSchematic(): Promise<void> {
		void this.whenLoaded();
		return this.schematicShown;
	}

	//#region The views

	/** A view shows the session, until it is disposed. */
	attach(view: object): void {
		this.views.add(view);
	}

	detach(view: object): void {
		this.views.delete(view);
		this.shown.delete(view);
	}

	/**
	 * A view is shown or hidden. The run goes on while one of the session's
	 * views is shown; when none is, another view of the file shows in their
	 * place, and the board stops, as a player does. A view hidden for the
	 * other of the two is not: Card Detail hides one as it shows the other,
	 * so with two views the session looks once both have been told.
	 */
	setVisible(view: object, visible: boolean): void {
		if (visible) {
			this.shown.add(view);
			return;
		}
		this.shown.delete(view);
		if (!this.runWanted) {
			return;
		}
		if (this.views.size <= 1) {
			this.stopRun();
			return;
		}
		queueMicrotask(() => {
			if (!this.disposed && this.runWanted && this.shown.size === 0) {
				this.stopRun();
			}
		});
	}

	//#endregion

	//#region The file and its builds

	private followShared(files: readonly IBaseHalfWorldUsedFileRead[]): void {
		const next = new Map(files.map(file => [file.resource.toString(), file.resource]));
		for (const id of [...this.sharedWatches.keys()]) {
			if (!next.has(id)) {
				this.sharedWatches.deleteAndDispose(id);
			}
		}
		for (const [id, file] of next) {
			if (!this.sharedWatches.has(id)) {
				this.sharedWatches.set(id, this.fileService.watch(file));
			}
		}
		this.sharedFiles = [...next.values()];
	}

	/** Reads the file, and the files it shares sizes with, and builds the board, unless what is shown is what the files hold. */
	private async load(): Promise<void> {
		if (this.disposed) {
			return;
		}
		const load = ++this.loads;
		const stale = () => this.disposed || load !== this.loads;
		let text: string;
		let fileVersion: string;
		try {
			const content = await this.fileService.readFile(this.resource);
			if (stale()) {
				return;
			}
			fileVersion = baseHalfBoardVersion(content);
			if (fileVersion === this.shownVersion) {
				return;
			}
			text = baseHalfBoardFileText(content.value.toString());
		} catch (error) {
			if (!stale()) {
				this.shownVersion = undefined;
				this.followShared([]);
				this.forgetBuilt();
				this.missing = localize('basehalf.board.missing', "This board file can't be read: {0}", getErrorMessage(error));
				this.state = 'missing';
				this.ended();
				this.fire({ built: true, strip: true });
			}
			return;
		}
		const reads = new BaseHalfWorldFileReads(this.fileService, this.resource);
		const shared = await reads.shared(text, this.resource.path);
		if (stale()) {
			return;
		}
		this.followShared(reads.files);
		const version = baseHalfWorldReadVersion(fileVersion, reads.files);
		if (version === this.shownVersion) {
			return;
		}
		this.shownVersion = version;
		const replaced = () => this.disposed || this.shownVersion !== version;
		this.building = true;
		this.fire({ building: true });
		let built: IBaseHalfBoardBuilt | undefined;
		try {
			built = await this.engineService.build(this.engineKey, text, {
				board: true, ...(shared ? { shared } : {}),
				// The schematic comes before the copper: the views show it while the copper is drawn.
				schematic: reply => {
					if (!replaced()) {
						this.schematic = reply.schematic;
						this.schematicFailure = reply.failure;
						this.schematicTook = reply.took;
						this.resolveSchematicShown();
						this.fire({ schematic: true, strip: true });
					}
				}
			});
		} catch (error) {
			if (!replaced()) {
				this.building = false;
				this.logService.error('[BaseHalf] the engine failed to build a board', error);
				// What was built before stays in view, and the next change of the file tries again.
				this.engineFailure = getErrorMessage(error);
				if (!this.board) {
					this.fileErrors = undefined;
					this.missing = undefined;
				}
				this.state = this.board ? 'built' : 'failed';
				this.ended();
				this.fire({ built: true, building: true, strip: true });
			}
			return;
		}
		if (!built || replaced()) {
			return;
		}
		this.building = false;
		if (built.errors) {
			this.forgetBuilt();
			this.fileErrors = built.errors;
			this.state = 'fileErrors';
			this.ended();
			this.fire({ built: true, building: true, strip: true, selection: true });
		} else if (built.board) {
			this.showBuilt(built.board, built.routing, text, shared);
		}
	}

	/** The first build ended, however it ended. */
	private ended(): void {
		this.resolveLoaded();
		if (this.state !== 'built' || this.schematicFailure !== undefined) {
			this.resolveSchematicShown();
		}
	}

	private showBuilt(board: IBaseHalfBoardBuiltData, routing: string | undefined, text: string, shared: IBaseHalfWorldSharedFiles | undefined): void {
		this.engineFailure = undefined;
		this.fileErrors = undefined;
		this.missing = undefined;
		this.board = board;
		this.routing = routing;
		this.builtText = text;
		this.builtShared = shared;
		this.builds++;
		this.problems = baseHalfBoardProblems(board, routing);
		// The ring stays around the finding it was put around while the board still has it, where it is now.
		this.ring = this.ring ? this.problems.find(problem => problem.id === this.ring!.id && problem.at) : undefined;
		// What a run before this build left in the strip goes: a run that is wanted starts again below.
		this.forgetRunLeft();
		const runnable = baseHalfBoardRunnable(board);
		if (!runnable && this.runWanted) {
			// The board has nothing to run any more: no microcontroller with a firmware, and no logic.
			this.stopRun();
		}
		const kept = keepBaseHalfBoardSelection(this.selection, board);
		const changed = kept?.part !== this.selection?.part || kept?.net !== this.selection?.net || kept?.pin !== this.selection?.pin;
		this.selection = kept;
		this.state = 'built';
		this.ended();
		this.fire({ built: true, building: true, strip: true, run: true, selection: changed });
		// A changed board file starts the run again with what it holds now.
		if (this.runWanted) {
			void this.beginRun();
		}
	}

	/**
	 * Nothing of a build is shown any more, and nothing of it is selected.
	 * A run that is wanted starts again with the file that builds.
	 */
	private forgetBuilt(): void {
		this.building = false;
		this.board = undefined;
		this.routing = undefined;
		this.builtText = undefined;
		this.builtShared = undefined;
		this.schematic = undefined;
		this.schematicFailure = undefined;
		this.problems = [];
		this.ring = undefined;
		this.engineFailure = undefined;
		this.fileErrors = undefined;
		this.missing = undefined;
		this.runStarts++;
		this.dropRun();
		this.forgetRunLeft();
		if (this.runWanted) {
			this.setRunState('waiting');
		}
		this.selection = undefined;
	}

	//#endregion

	//#region Selection and the ring

	/** What is selected on the board, from either view. A selection takes the ring from a finding's place. */
	select(selection: IBaseHalfBoardSelection | undefined): void {
		this.selection = selection;
		const ring = this.ring !== undefined;
		this.ring = undefined;
		this.fire({ selection: true, strip: ring });
	}

	/** Puts the ring around the place of a line of the strip. */
	setRing(problem: IBaseHalfBoardProblem | undefined): void {
		this.ring = problem;
		this.fire({ strip: true });
	}

	//#endregion

	//#region Running the board

	/** Whether the board can run: a microcontroller with its firmware, logic, or both. */
	get runnable(): boolean {
		return !!baseHalfBoardRunnable(this.board);
	}

	/** Run, and Stop while the board runs. Answers whether it runs now. */
	toggleRun(): boolean {
		if (this.runWanted) {
			this.stopRun();
			return false;
		}
		if (baseHalfBoardRunnable(this.board)) {
			this.runWanted = true;
			this.runAsked = true;
			this.fire({ run: true });
			void this.beginRun();
			return true;
		}
		return false;
	}

	private setRunState(state: BaseHalfBoardRunState): void {
		this.runState = state;
		if (state === 'off' || state === 'waiting') {
			this.runTime = undefined;
		}
	}

	/**
	 * Ends the run: the lights go dark, a pressed button is let go, and the
	 * time is no longer shown. What the run sent and found stays in the strip
	 * until the next Run, or until the board is built again.
	 */
	stopRun(): void {
		this.runWanted = false;
		this.runStarts++;
		this.dropRun();
		this.followRunFiles([]);
		this.runFileChanged.cancel();
		this.setRunState('off');
		this.fire({ run: true, frame: true, pressed: true, strip: true });
	}

	/** Takes the run out of the worker, with what the views show of a board that runs. */
	private dropRun(): void {
		this.run?.dispose();
		this.run = undefined;
		this.pressed = undefined;
		this.runNotes = [];
		this.runUnknown = [];
		this.lights.clear();
		this.displays.clear();
		this.nets.clear();
		this.parts.clear();
	}

	/** What a run left in the strip goes: its findings with their ring, its line, and what it sent. */
	private forgetRunLeft(): void {
		if (this.ring && this.runProblems.some(problem => problem.id === this.ring!.id)) {
			this.ring = undefined;
		}
		this.runFindings = [];
		this.runProblems = [];
		this.runLine = undefined;
		this.runChip = undefined;
		this.serial = [];
	}

	private startRunAgain(): void {
		if (this.runWanted && !this.disposed) {
			void this.beginRun();
		}
	}

	private followRunFiles(files: readonly URI[]): void {
		const next = new Map(files.map(file => [file.toString(), file]));
		for (const id of [...this.runFileWatches.keys()]) {
			if (!next.has(id)) {
				this.runFileWatches.deleteAndDispose(id);
			}
		}
		for (const [id, file] of next) {
			if (!this.runFileWatches.has(id)) {
				this.runFileWatches.set(id, this.fileService.watch(file));
			}
		}
		this.runFiles = [...next.values()];
	}

	/**
	 * Starts the run with what its files hold now: from 0, in place of a run
	 * that goes. A firmware or a netlist that cannot be read or run is said
	 * in a line of the strip, and the run starts with the next change of one
	 * of the files.
	 */
	private async beginRun(): Promise<void> {
		const start = ++this.runStarts;
		this.dropRun();
		this.forgetRunLeft();
		const board = this.board;
		const text = this.builtText;
		const shared = this.builtShared;
		const runnable = baseHalfBoardRunnable(board);
		if (!this.runWanted || !board || text === undefined || !runnable) {
			this.fire({ run: true, frame: true, strip: true, serial: true });
			return;
		}
		this.setRunState('waiting');
		this.fire({ run: true, frame: true, strip: true, serial: true, pressed: true });
		const replaced = () => this.disposed || start !== this.runStarts || !this.runWanted;
		const refuse = (line: string) => {
			this.runLine = line;
			this.fire({ strip: true });
		};
		// The firmware and the netlists are named from the board file's folder, and followed from here on.
		const folder = dirname(this.resource);
		const firmware = runnable.firmware !== undefined ? resolvePath(folder, runnable.firmware) : undefined;
		const eepromFile = runnable.eeprom !== undefined ? resolvePath(folder, runnable.eeprom) : undefined;
		const netlistFiles = runnable.netlists.map(netlist => ({ netlist, file: resolvePath(folder, netlist) }));
		this.followRunFiles([...(firmware ? [firmware] : []), ...(eepromFile ? [eepromFile] : []), ...netlistFiles.map(each => each.file)]);
		let bytes: Uint8Array | undefined;
		if (firmware && runnable.firmware !== undefined) {
			try {
				const content = await this.fileService.readFile(firmware, { limits: { size: FIRMWARE_MAX_BYTES } });
				if (replaced()) {
					return;
				}
				// Intel HEX, or for an RP2040 a UF2 file or a binary image, by its name (D208).
				const read = readBaseHalfBoardFirmwareNamed(content.value.buffer, runnable.firmware);
				if (!read.bytes) {
					refuse(localize('basehalf.board.run.firmwareWrong', "The firmware {0} {1}.", runnable.firmware, read.problem));
					return;
				}
				bytes = read.bytes;
			} catch (error) {
				if (!replaced()) {
					refuse(toFileOperationResult(error) === FileOperationResult.FILE_NOT_FOUND
						? localize('basehalf.board.run.firmwareMissing', "The firmware {0} cannot be read: there is no such file.", runnable.firmware)
						: localize('basehalf.board.run.firmwareUnreadable', "The firmware {0} cannot be read: {1}", runnable.firmware, getErrorMessage(error)));
				}
				return;
			}
		}
		// The file the chip's EEPROM is written from goes to the worker as it is, which reads it by the chip's kind (D212).
		let eeprom: { readonly name: string; readonly content: Uint8Array } | undefined;
		if (eepromFile && runnable.eeprom !== undefined) {
			try {
				const content = await this.fileService.readFile(eepromFile, { limits: { size: FIRMWARE_MAX_BYTES } });
				if (replaced()) {
					return;
				}
				eeprom = { name: runnable.eeprom, content: content.value.buffer };
			} catch (error) {
				if (!replaced()) {
					refuse(toFileOperationResult(error) === FileOperationResult.FILE_NOT_FOUND
						? localize('basehalf.board.run.eepromMissing', "The EEPROM's file {0} cannot be read: there is no such file.", runnable.eeprom)
						: localize('basehalf.board.run.eepromUnreadable', "The EEPROM's file {0} cannot be read: {1}", runnable.eeprom, getErrorMessage(error)));
				}
				return;
			}
		}
		// The netlists go to the worker as the text of their files. It reads them, and says of one that is not there, or cannot
		// be run, what the command says of it.
		const netlists: Record<string, BaseHalfBoardNetlistFile> = {};
		for (const { netlist, file } of netlistFiles) {
			try {
				netlists[netlist] = { text: (await this.fileService.readFile(file, { limits: { size: NETLIST_MAX_BYTES } })).value.toString() };
			} catch (error) {
				// The worker ends the sentence that says why.
				netlists[netlist] = toFileOperationResult(error) === FileOperationResult.FILE_NOT_FOUND ? {} : { why: getErrorMessage(error).replace(/\.$/, '') };
			}
			if (replaced()) {
				return;
			}
		}
		let began = false;
		this.run = this.engineService.run({ text, ...(shared ? { shared } : {}), ...(bytes ? { firmware: bytes } : {}), ...(netlistFiles.length > 0 ? { netlists } : {}), ...(eeprom ? { eeprom } : {}) }, {
			started: run => {
				if (!replaced()) {
					began = true;
					this.runStarted(run);
				}
			},
			frame: frame => {
				if (!replaced()) {
					this.runFrame(frame);
				}
			},
			ended: message => {
				if (replaced()) {
					return;
				}
				this.run = undefined;
				if (began) {
					// The worker ended or the engine failed: nothing runs any more, and the control is Run again.
					this.stopRun();
					this.runLine = localize('basehalf.board.run.ended', "The run ended: {0}", message);
				} else {
					// The run cannot begin with these files: it starts with the next change of one of them.
					this.runLine = message;
				}
				this.fire({ strip: true });
			}
		});
	}

	private runStarted(run: BaseHalfBoardRunStarted): void {
		this.runChip = run.chip?.part;
		this.setRunState(run.powered ? 'running' : 'no power');
		this.runTime = run.powered ? { time: 0, behind: 0 } : undefined;
		const findings = this.addRunFindings(run.findings);
		this.fire({ run: true, frame: true, strip: findings });
	}

	private runFrame(frame: BaseHalfBoardRunFrame): void {
		this.runTime = { time: frame.time, behind: frame.behind };
		for (const [light, strength] of Object.entries(frame.lights)) {
			if (strength > 0) {
				this.lights.set(light, strength);
			} else {
				this.lights.delete(light);
			}
		}
		for (const [net, state] of Object.entries(frame.nets ?? {})) {
			this.nets.set(net, state);
		}
		for (const [part, state] of Object.entries(frame.parts ?? {})) {
			this.parts.set(part, state);
		}
		// The pages of each display's panel that changed (D207).
		for (const [part, told] of Object.entries(frame.displays ?? {})) {
			this.displays.set(part, baseHalfBoardApplyDisplay(this.displays.get(part), told));
		}
		const serial = frame.serial.length > 0;
		if (serial) {
			this.serial = addBaseHalfBoardSerial(this.serial, frame.serial);
		}
		const findings = this.addRunFindings(frame.findings);
		if (frame.unknown) {
			this.runUnknownTold = true;
			this.runUnknown = frame.unknown;
			this.runNotes = baseHalfBoardRunUnknownLines(this.board, frame.unknown);
			if (this.ring?.id.startsWith('run|not known|')) {
				this.ring = this.runNotes.find(note => note.id === this.ring!.id && note.at);
			}
		}
		this.fire({ frame: true, serial, strip: findings || !!frame.unknown });
	}

	private addRunFindings(findings: readonly IBaseHalfBoardRunnerFinding[]): boolean {
		if (findings.length === 0) {
			return false;
		}
		this.runFindings.push(...findings);
		this.runProblems = baseHalfBoardRunProblems(this.board, this.runChip, this.runFindings);
		return true;
	}

	/**
	 * A button of the running board goes down, from either view. Answers what
	 * lets it go, which does nothing once the run that pressed it is gone.
	 */
	press(button: string): (() => void) | undefined {
		const run = this.run;
		if (!run || this.runState !== 'running') {
			return undefined;
		}
		const set = (down: boolean) => {
			// A run that started again meanwhile has no button down.
			if (this.run !== run || (this.pressed === button) === down) {
				return;
			}
			run.press(button, down);
			this.pressed = down ? button : undefined;
			this.fire({ pressed: true });
		};
		set(true);
		return () => set(false);
	}

	/** Whether a run is in the worker. */
	get running(): boolean {
		return this.run !== undefined && this.runState === 'running';
	}

	//#endregion
}

export const IBaseHalfBoardSessions = createDecorator<IBaseHalfBoardSessions>('baseHalfBoardSessions');

/** The sessions of the board files open in Card Detail, one for each file, shared by the views of it. */
export interface IBaseHalfBoardSessions {
	readonly _serviceBrand: undefined;
	/** The session of a file, made for the first view that asks and ended with the last that lets it go. */
	acquire(resource: URI, path: string): IReference<BaseHalfBoardSession>;
}

export class BaseHalfBoardSessions implements IBaseHalfBoardSessions {
	declare readonly _serviceBrand: undefined;

	private readonly sessions = new Map<string, { readonly session: BaseHalfBoardSession; count: number }>();

	constructor(@IInstantiationService private readonly instantiationService: IInstantiationService) { }

	acquire(resource: URI, path: string): IReference<BaseHalfBoardSession> {
		const key = resource.toString();
		let entry = this.sessions.get(key);
		if (!entry) {
			entry = { session: this.instantiationService.createInstance(BaseHalfBoardSession, resource, path), count: 0 };
			this.sessions.set(key, entry);
		}
		entry.count++;
		const held = entry;
		let released = false;
		return {
			object: held.session,
			dispose: () => {
				if (released) {
					return;
				}
				released = true;
				if (--held.count === 0 && this.sessions.get(key) === held) {
					this.sessions.delete(key);
					held.session.dispose();
				}
			}
		};
	}
}

registerSingleton(IBaseHalfBoardSessions, BaseHalfBoardSessions, InstantiationType.Delayed);

