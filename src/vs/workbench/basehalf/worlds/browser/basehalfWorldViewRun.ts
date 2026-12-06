/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import './media/basehalfWorldViewRun.css';
import { $, addDisposableListener, append, clearNode } from '../../../../base/browser/dom.js';
import { status } from '../../../../base/browser/ui/aria/aria.js';
import { RunOnceScheduler } from '../../../../base/common/async.js';
import { Codicon } from '../../../../base/common/codicons.js';
import { getErrorMessage } from '../../../../base/common/errors.js';
import { ThemeIcon } from '../../../../base/common/themables.js';
import { Disposable, DisposableMap, DisposableStore, toDisposable } from '../../../../base/common/lifecycle.js';
import { basename, dirname, isEqual, resolvePath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { localize } from '../../../../nls.js';
import { readBaseHalfBoardFirmwareNamed } from '../../../../platform/basehalfBoards/common/basehalfBoardFirmware.js';
import { BASEHALF_BOARD_AMBIENT } from '../../../../platform/basehalfBoards/common/basehalfBoardRatings.js';
import { BaseHalfBoardNetlistFile } from '../../../../platform/basehalfBoards/common/basehalfBoardRunFiles.js';
import { BASEHALF_BOARD_SERIAL_FILE_MOST, baseHalfBoardSerialLines, baseHalfBoardWideCharacter } from '../../../../platform/basehalfBoards/common/basehalfBoardSerialHost.js';
import { BaseHalfWorldVec3, IBaseHalfWorld, IBaseHalfWorldDisplay, IBaseHalfWorldTrail, baseHalfWorldTrailName } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { baseHalfWorldColor } from '../../../../platform/basehalfWorlds/common/basehalfWorldMeshFiles.js';
import { BaseHalfWorldColor } from '../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';
import { BASEHALF_WORLD_TRAIL_KEPT_MOST, baseHalfWorldValueAt, baseHalfWorldWrittenPlaceMatrix } from '../../../../platform/basehalfWorlds/common/basehalfWorldTrails.js';
import { readBaseHalfWorld } from '../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import { IFileDialogService } from '../../../../platform/dialogs/common/dialogs.js';
import { FileOperationResult, toFileOperationResult } from '../../../../platform/files/common/files.js';
import { addBaseHalfBoardSerial, baseHalfBoardRunTimeText, baseHalfBoardSerialShown, IBaseHalfBoardSerialLine } from '../common/basehalfRunText.js';
import { IBaseHalfWorldRunBodyData, IBaseHalfWorldRunBoardData, IBaseHalfWorldRunBoardFiles, IBaseHalfWorldRunFindingData, IBaseHalfWorldRunFrameData, IBaseHalfWorldRunMeshData, IBaseHalfWorldRunNumber, IBaseHalfWorldRunStartedData, IBaseHalfWorldRunStreamData } from '../common/basehalfWorldRunData.js';
import { IBaseHalfWorldRun, IBaseHalfWorldRunService } from '../common/basehalfWorldRunService.js';
import {
	baseHalfWorldBodilessLightsLine,
	baseHalfWorldControls,
	baseHalfWorldDrivenJoints,
	baseHalfWorldFacesBox,
	baseHalfWorldFullTrailLine,
	baseHalfWorldHeats,
	baseHalfWorldHeatShare,
	baseHalfWorldLamps,
	baseHalfWorldPartFaces,
	baseHalfWorldPlacedLine,
	baseHalfWorldRunFindingLine,
	baseHalfWorldRunnable,
	baseHalfWorldRunNumberText,
	baseHalfWorldSendProblem,
	baseHalfWorldSerialLabel,
	baseHalfWorldSerialPorts,
	baseHalfWorldStreamLine,
	baseHalfWorldTrailColor,
	baseHalfWorldUnmeasuredHeatLine,
	IBaseHalfWorldRunnableBoard,
	IBaseHalfWorldSerialPort
} from '../common/basehalfWorldRunState.js';
import { BaseHalfWorldDrawnTrail } from '../common/basehalfWorldRunTrails.js';
import { IBaseHalfWorldFileRead } from '../common/basehalfWorldUsedFiles.js';
import { applyBaseHalfWorldMatrix, BaseHalfWorldMatrix, baseHalfWorldMatrixAfter } from '../common/basehalfWorldJoints.js';
import { baseHalfWorldPointInView, IBaseHalfWorldLook, IBaseHalfWorldViewPoint } from '../common/basehalfWorldLook.js';
import type { BaseHalfWorldView } from './basehalfWorldView.js';
import { IBaseHalfWorldViewGrab } from './basehalfWorldViewGestures.js';
import { BaseHalfWorldViewPull } from './basehalfWorldViewPull.js';
import { IBaseHalfWorldSceneDisplay, IBaseHalfWorldSceneHeat, IBaseHalfWorldSceneLight } from './basehalfWorldViewScene.js';
import { baseHalfBoardApplyDisplay, baseHalfBoardShownPixels, BASEHALF_BOARD_DISPLAY_PAGE, IBaseHalfBoardShownDisplay } from '../../boards/common/basehalfBoardDisplays.js';
import { baseHalfWorldDisplayPlace } from '../../../../platform/basehalfWorlds/common/basehalfWorldDisplayPlace.js';
import { baseHalfWorldFaceNameMatches } from '../../../../platform/basehalfWorlds/common/basehalfWorldFaceNames.js';

/** How long the view waits for more changes of a firmware or a netlist before the run starts again with it. */
const RUN_FILE_CHANGE_DELAY_MS = 100;
/**
 * A firmware file is what a compiler wrote: a larger one is not read. A UF2 file of an RP2040 takes two of its bytes for
 * each of its flash's 16 MB at most (D208).
 */
const FIRMWARE_MAX_BYTES = 32 * 1024 * 1024;
/** A netlist file is text that a synthesizer wrote: a larger one is not read. */
const NETLIST_MAX_BYTES = 16 * 1024 * 1024;
/** Whether a light is seen is asked again at most this often while the same lights are lit, in milliseconds: a pick for each light at every picture would cost a large world its frames. */
const GLOWS_SEEN_MS = 100;

/**
 * Where a run of the view's world stands: no run is wanted; one is wanted and
 * has not begun, or cannot begin until a file changes; or the world runs.
 */
export type BaseHalfWorldRunState = 'off' | 'waiting' | 'running';

/** A line of the strip that a run adds: the words, the object a click selects, and whether it is shown whole or is quiet. */
export interface IBaseHalfWorldRunLine {
	readonly text: string;
	readonly object?: string;
	readonly whole?: boolean;
	readonly quiet?: boolean;
}

/** The entry of a serial port of a board in the strip: its label, its text, the field that sends to it, and the button that sends it a file a line at a time (D190). */
interface IPortEntry {
	readonly board: string;
	/** The pin it sends on as the run names it, `U1.PD1`, and the chip's own name of the pin its receiver reads, `PD0`; its receiving pin as the run names it, `U1.PD0`. */
	readonly out: string;
	readonly in: string;
	readonly receiving: string;
	readonly element: HTMLElement;
	readonly label: HTMLElement;
	readonly text: HTMLElement;
	/** The row of the field and the button, while the world runs. */
	readonly sending: HTMLElement;
	readonly field: HTMLInputElement;
	readonly file: HTMLButtonElement;
	/** What was sent of a file, under the field (D190). */
	readonly status: HTMLElement;
	readonly problem: HTMLElement;
	readonly store: DisposableStore;
	baud: number | undefined;
	/** What it sent, the newest of it as the view keeps it. */
	kept: string;
	/** Which of the lines sent before the arrow keys have put in the field, from the newest, and what was typed before. */
	recalled: number;
	typed: string;
	/** The file sent to it a line at a time in this run, by its name, with where its sending stands as the worker last told it (D190). */
	sent: { readonly file: string; stream: IBaseHalfWorldRunStreamData | undefined } | undefined;
}

/**
 * A run of the world in its view (docs/specs/world-running.md, "A run in the
 * world view", D184), which is what the view's state Run is for (D215): Run
 * and Stop with the world's time, the files of the
 * run read and followed, the run started in the worker of boards with the
 * world as the view read it, the joints the worker tells set into the view's
 * values of the joints, the lights of the boards drawn on their bodies, a
 * control pressed with the pointer, the serial text of each board with a
 * field that sends to each of its ports, the findings in the strip, the
 * numbers of the run at the top of the panel with the temperature of each
 * body, an object drawn by its body's temperature, each trail drawn as it
 * grows (D189), and a new start when a file of the run changes.
 *
 * A part of the world view: it keeps the run, and reaches the files, the
 * joints, the scene, the controls, the strip, and the panel through `view`.
 */
export class BaseHalfWorldViewRun extends Disposable {

	/** Whether the world is to run: from Run until Stop, or until the view goes to Arrange, through every change of its files. */
	private wanted = false;
	state: BaseHalfWorldRunState = 'off';
	private run: IBaseHalfWorldRun | undefined;
	/** Counts the starts of a run, so that what a start before this one reads or hears is let go. */
	private starts = 0;
	/** The world as the file has it, its text, and what was read with it, as it was shown last. */
	private world: IBaseHalfWorld | undefined;
	private text = '';
	private read: IBaseHalfWorldFileRead | undefined;
	/** The boards the world runs, when it can run. */
	private runnable: readonly IBaseHalfWorldRunnableBoard[] | undefined;
	/** Where the joints stood when Run was pressed: a new start puts those a drive moves back there. */
	private setUp: ReadonlyMap<string, number> | undefined;
	/** Where the joints stood when the view went to Run: Arrange puts every one back there (D215). */
	private arranged: ReadonlyMap<string, number> = new Map();
	private controls: ReadonlyMap<string, string> = new Map();
	/** The objects of the world that show a light of a board, by the light as `pcb.D3` (docs/specs/world-running.md, "Lights"). */
	private lamps: ReadonlyMap<string, readonly string[]> = new Map();
	/** The objects of the world that show a body of a board, each with the body as `pcb.hotend` (docs/specs/world-running.md, "Heats"). */
	private heats: ReadonlyMap<string, string> = new Map();
	/** How each body stood when the run began, by its place, from where the world is drawn, and the places of the bodies the run moves (D193). */
	private movesAtRun: readonly (BaseHalfWorldMatrix | undefined)[] = [];
	private movingBodies: readonly number[] = [];
	/** The bodies a person's hand can pull, by their places in the view, and the hand (D217). */
	private byHand: ReadonlySet<number> = new Set();
	private readonly pull: BaseHalfWorldViewPull;
	/** The bodies of the boards of the run as it began, with the most each takes, and the air of the run. */
	private bodies: readonly IBaseHalfWorldRunBodyData[] = [];
	private air = BASEHALF_BOARD_AMBIENT;
	/** How far each object that shows a body is drawn toward the colour of heat now, as the scene was told it. */
	private heatsShown = '';
	/** The trails drawn, by their names, with the colour of each (D189) and the object each is made on (D190): they stay after Stop, and go with Arrange, a Reset of a joint a drive moves, and an error of the file. */
	private readonly trails = new Map<string, BaseHalfWorldDrawnTrail>();
	private readonly trailColors = new Map<string, BaseHalfWorldColor>();
	private readonly trailOn = new Map<string, IBaseHalfWorldTrail['on']>();
	/** The boards of the run as it began, the lights that are lit by board and part, and the control the pointer holds. */
	private boards: readonly IBaseHalfWorldRunBoardData[] = [];
	readonly lights = new Map<string, Map<string, number>>();
	pressed: string | undefined;
	private findings: IBaseHalfWorldRunFindingData[] = [];
	/** Why a run cannot begin, or ended by itself. */
	private line: string | undefined;
	private numbers: IBaseHalfWorldRunNumber[] = [];
	/** The lines sent to the boards in this run, the newest last, which the arrow keys of a field put back. */
	private readonly sentLines: string[] = [];
	/** The files of the run beside the world, the firmware and the netlists of its boards, which are followed while a run is wanted. */
	private files: readonly URI[] = [];
	private readonly fileWatches = this._register(new DisposableMap<string>());
	private readonly fileChanged = this._register(new RunOnceScheduler(() => this.startAgain(), RUN_FILE_CHANGE_DELAY_MS));
	/** The lights as the scene draws them now, and whether each was seen when that was last asked. */
	private drawn: readonly IBaseHalfWorldSceneLight[] = [];
	private seen: { readonly at: number; readonly of: readonly IBaseHalfWorldSceneLight[]; readonly look: IBaseHalfWorldLook; readonly looking: string; readonly seen: boolean[] } | undefined;
	/** Where the lights are on their boards' bodies, worked out once for each build. */
	private lightPlaces = new Map<string, { readonly body: number; readonly faces: readonly number[]; readonly middle: [number, number, number]; readonly reach: number } | undefined>();
	/** The faces of objects that show a display of a board, as the file has them, and what each display shows while the world runs, by its part as `pcb.U5` (D207). */
	private screens: readonly IBaseHalfWorldDisplay[] = [];
	private readonly shownDisplays = new Map<string, IBaseHalfBoardShownDisplay>();
	/** Where each panel lies, by its object, its face, and its rows, worked out once for a build. */
	private readonly displayPlaces = new Map<string, { readonly body: number; readonly corners: readonly [BaseHalfWorldVec3, BaseHalfWorldVec3, BaseHalfWorldVec3] } | undefined>();

	private readonly panel: HTMLElement;
	private readonly rows: HTMLElement;
	/** The flame of each row of a body, by its row. */
	private readonly flames = new WeakMap<HTMLElement, HTMLElement>();
	/** The entries of the serial ports, after the lines of the strip. */
	readonly serialBox: HTMLElement;
	private readonly ports: IPortEntry[] = [];

	constructor(
		private readonly view: BaseHalfWorldView,
		head: HTMLElement,
		strip: HTMLElement,
		@IBaseHalfWorldRunService private readonly runService: IBaseHalfWorldRunService,
		@IFileDialogService private readonly fileDialogService: IFileDialogService
	) {
		super();
		this.pull = new BaseHalfWorldViewPull(view);
		// The numbers of the run stand at the top of the panel, while the world runs.
		this.panel = $('.basehalf-world-view-panel-part.basehalf-world-view-run-numbers.hidden');
		this.panel.setAttribute('data-testid', 'world-run-numbers');
		head.parentElement?.insertBefore(this.panel, head);
		const heading = append(this.panel, $('.basehalf-world-view-numbers-heading'));
		heading.setAttribute('role', 'heading');
		heading.setAttribute('aria-level', '3');
		append(heading, $('span.basehalf-world-view-numbers-heading-name')).textContent = localize('basehalf.world.run.numbers', "Run");
		this.rows = append(this.panel, $('.basehalf-world-view-run-rows'));
		this.rows.setAttribute('role', 'list');
		this.serialBox = append(strip, $('.basehalf-world-view-serial-ports.hidden'));
		this.serialBox.setAttribute('role', 'group');
		this.serialBox.setAttribute('aria-label', localize('basehalf.world.run.serial', "What the boards send"));
		// The firmware files and the netlist files of a run are followed as the world file is.
		this._register(this.view.fileService.onDidFilesChange(event => {
			if (this.files.some(file => event.contains(file))) {
				this.fileChanged.schedule();
			}
		}));
		this._register(this.view.fileService.onDidRunOperation(event => {
			if (this.files.some(file => isEqual(event.resource, file) || (event.target && isEqual(event.target.resource, file)))) {
				this.fileChanged.schedule();
			}
		}));
		this._register(toDisposable(() => {
			// Closing the view ends the run.
			this.wanted = false;
			this.dropRun();
			for (const port of this.ports) {
				port.store.dispose();
			}
		}));
	}

	/** Whether a run is wanted: while it is, the run holds the joints. */
	get holds(): boolean {
		return this.wanted;
	}

	/** Whether a field of a serial port has the keyboard. */
	get hasKeyboard(): boolean {
		const active = this.serialBox.ownerDocument.activeElement;
		return !!active && this.serialBox.contains(active);
	}

	// --- the two states and the control

	/** The view went to Run: the world runs. */
	enter(): void {
		this.arranged = this.view.joints.values.movedValues();
		this.start();
	}

	/**
	 * The view goes to Arrange: the run ends, and the world stands as it was
	 * arranged when the view went to Run. Each joint is where it stood then,
	 * where a slider had moved it too, and each body where the joints and the
	 * files have it; what the run drew, found, and was sent is gone (D215).
	 */
	leave(): void {
		this.end();
		this.forgetLeft();
		this.clearTrails();
		this.setUp = undefined;
		const joints = this.view.joints;
		const values = joints.values;
		const back = new Map<string, number>();
		for (const name of values.movedValues().keys()) {
			const file = values.fileValue(name);
			if (file !== undefined) {
				back.set(name, file);
			}
		}
		for (const [name, value] of this.arranged) {
			back.set(name, value);
		}
		this.arranged = new Map();
		values.set(back);
		joints.setRunMoves(undefined);
		this.view.showProblems();
	}

	/** Stop, and Run while the world stands still in Run. */
	toggle(): void {
		this.view.host.noteUserInteraction();
		if (this.wanted) {
			this.end();
		} else {
			this.start();
		}
	}

	private start(): void {
		if (this.runnable && !this.wanted) {
			this.wanted = true;
			this.view.controls.setRunning(true);
			status(localize('basehalf.world.run.runsStatus', "The world runs"));
			void this.begin(false);
		}
	}

	/** A hand ends the run. */
	private end(): void {
		if (this.wanted) {
			this.stop();
			status(localize('basehalf.world.run.stoppedStatus', "The world stopped"));
		}
	}

	/**
	 * Ends the run: a held control is let go, the lights go out, and the time
	 * and the numbers of the run go. The world stays where the run left it, as
	 * a preview; what the run sent and found stays in the strip until the next
	 * Run, or until the world is built again.
	 */
	stop(): void {
		if (!this.wanted && this.state === 'off') {
			return;
		}
		this.wanted = false;
		this.starts++;
		// What the trails were last told stays drawn, the stretch being made with it.
		for (const trail of this.trails.values()) {
			trail.settle();
		}
		// A file that was being sent goes no further: its line says where it stopped (D190).
		for (const port of this.ports) {
			const stream = port.sent?.stream;
			if (port.sent && stream && !stream.ended) {
				port.sent.stream = { ...stream, ended: 'stopped' };
				this.showSent(port);
			}
		}
		this.dropRun();
		this.follow([]);
		this.fileChanged.cancel();
		this.view.controls.setRunning(false);
		this.setState('off');
		this.view.joints.setRun(undefined);
		this.showPorts();
		// The quiet lines of a world that runs go; its findings stay.
		this.view.showProblems();
	}

	private setState(state: BaseHalfWorldRunState): void {
		this.state = state;
		this.view.root.setAttribute('data-world-run', state);
		if (state !== 'running') {
			this.view.controls.setRunTime(undefined);
			this.view.root.removeAttribute('data-world-run-time');
		}
	}

	// --- the builds of the view

	/** A build of the file was shown: the world can run or not, and a run that is wanted starts again with the files as they are now. */
	built(world: IBaseHalfWorld, text: string, read: IBaseHalfWorldFileRead): void {
		this.world = world;
		this.text = text;
		this.read = read;
		const resource = this.view.resource;
		this.runnable = resource ? baseHalfWorldRunnable(world, resource.path, read.boards) : undefined;
		this.controls = baseHalfWorldControls(world);
		this.lamps = baseHalfWorldLamps(world);
		this.heats = baseHalfWorldHeats(world);
		// A trail keeps its colour while it is drawn, also where the file no longer has it; each by its name, with the object it is made on (D190).
		for (const trail of world.trails ?? []) {
			const name = baseHalfWorldTrailName(trail);
			this.trailColors.set(name, baseHalfWorldTrailColor(world, name));
			this.trailOn.set(name, trail.on);
		}
		this.lightPlaces.clear();
		this.screens = world.displays ?? [];
		this.displayPlaces.clear();
		this.showTrails();
		// What a run before this build left in the strip goes: a run that is wanted starts again below.
		this.forgetLeft();
		// With nothing to run any more the view goes to Arrange, which ends the run.
		this.view.states.setRunnable(!!this.runnable);
		if (this.wanted) {
			void this.begin(true);
		}
	}

	/** No world is in view to run. A run that is wanted starts again with the file that builds. */
	forgotten(): void {
		this.world = undefined;
		this.read = undefined;
		this.runnable = undefined;
		this.lightPlaces.clear();
		this.screens = [];
		this.displayPlaces.clear();
		this.starts++;
		this.dropRun();
		this.forgetLeft();
		// An error of the file forgets the joints' preview, and the trails go with it.
		this.clearTrails();
		if (this.wanted) {
			this.setState('waiting');
		}
	}

	// --- a run

	/** A change of a firmware file or of a netlist file starts the run again with what the files hold now. */
	private startAgain(): void {
		if (this.wanted) {
			void this.begin(true);
		}
	}

	/** Follows the files of the run, in place of those of the run before. A file may not be there yet. */
	private follow(files: readonly URI[]): void {
		const next = new Map(files.map(file => [file.toString(), file]));
		for (const id of [...this.fileWatches.keys()]) {
			if (!next.has(id)) {
				this.fileWatches.deleteAndDispose(id);
			}
		}
		for (const [id, file] of next) {
			if (!this.fileWatches.has(id)) {
				this.fileWatches.set(id, this.view.fileService.watch(file));
			}
		}
		this.files = [...next.values()];
	}

	/**
	 * Starts the run with what its files hold now, from 0, in place of a run
	 * that goes. At Run, the joints start where the view has them; at a new
	 * start, those a drive moves go back where they stood at Run. A board file
	 * that is not there, and a firmware that cannot be read, are said in a
	 * line of the strip, and the run starts with the next change of a file.
	 */
	private async begin(again: boolean): Promise<void> {
		const start = ++this.starts;
		this.dropRun();
		this.forgetLeft();
		// At Run the trails drawn stay, and the run's own follow them; a new start puts them back as they were at Run.
		for (const trail of this.trails.values()) {
			if (again) {
				trail.back();
			} else {
				trail.begin();
			}
		}
		this.showTrails();
		const world = this.world;
		const read = this.read;
		const boards = this.runnable;
		const resource = this.view.resource;
		if (!this.wanted || !world || !read || !boards || !resource) {
			this.view.showProblems();
			return;
		}
		this.setState('waiting');
		// A new start puts the bodies back where they stood at Run, as it puts the joints a drive moves (D193).
		if (again) {
			this.view.joints.setRunMoves(undefined);
		}
		const driven = baseHalfWorldDrivenJoints(world);
		this.view.joints.setRun(driven);
		this.view.showProblems();
		const replaced = () => this.view.isDisposed || start !== this.starts || !this.wanted;
		const refuse = (line: string) => {
			this.line = line;
			this.view.showProblems();
		};
		// The joints: what the view shows at Run is the set-up, to which a new start puts the joints a drive moves back.
		const values = this.view.joints.values;
		if (!again || !this.setUp) {
			this.setUp = values.movedValues();
		} else {
			const back = new Map<string, number>();
			for (const name of driven) {
				const file = values.fileValue(name);
				if (file !== undefined) {
					back.set(name, this.setUp.get(name) ?? file);
				}
			}
			values.set(back);
		}
		// The world as it starts: read at the values of the joints that stand elsewhere than the file has them.
		const startValues = new Map([...values.movedValues()].filter(([name]) => world.parameters.has(name)));
		const posed = startValues.size > 0 ? readBaseHalfWorld(this.text, { set: startValues, shared: read.shared }) : read.reading;
		if (!posed.world) {
			refuse(posed.errors[0]?.message ?? '');
			return;
		}
		// The files of each board, named from the board file's folder, and followed from here on.
		const folderOf = (board: IBaseHalfWorldRunnableBoard) => dirname(resource.with({ path: board.path }));
		const named = boards.map(board => ({
			board,
			firmware: board.names.chip?.firmware !== undefined ? resolvePath(folderOf(board), board.names.chip.firmware) : undefined,
			eeprom: board.names.chip?.eeprom !== undefined ? resolvePath(folderOf(board), board.names.chip.eeprom) : undefined,
			netlists: board.names.netlists.map(netlist => ({ netlist, file: resolvePath(folderOf(board), netlist) }))
		}));
		this.follow(named.flatMap(each => [...(each.firmware ? [each.firmware] : []), ...(each.eeprom ? [each.eeprom] : []), ...each.netlists.map(netlist => netlist.file)]));
		const given: IBaseHalfWorldRunBoardFiles[] = [];
		for (const { board, firmware, eeprom: eepromFile, netlists } of named) {
			if (board.text === undefined) {
				refuse(localize('basehalf.world.run.boardMissing', "The board file {0} of \"{1}\" is not there or cannot be read.", board.file, board.object));
				return;
			}
			const chip = board.names.chip;
			let bytes: Uint8Array | undefined;
			if (firmware && chip?.firmware !== undefined) {
				try {
					const content = await this.view.fileService.readFile(firmware, { limits: { size: FIRMWARE_MAX_BYTES } });
					if (replaced()) {
						return;
					}
					// Intel HEX, or for an RP2040 a UF2 file or a binary image, by its name (D208).
					const program = readBaseHalfBoardFirmwareNamed(content.value.buffer, chip.firmware);
					if (!program.bytes) {
						refuse(localize('basehalf.world.run.firmwareWrong', "The firmware {0} of \"{1}.{2}\" {3}.", chip.firmware, board.object, chip.part, program.problem));
						return;
					}
					bytes = program.bytes;
				} catch (error) {
					if (!replaced()) {
						refuse(toFileOperationResult(error) === FileOperationResult.FILE_NOT_FOUND
							? localize('basehalf.world.run.firmwareMissing', "The firmware {0} of \"{1}.{2}\" cannot be read: there is no such file.", chip.firmware, board.object, chip.part)
							: localize('basehalf.world.run.firmwareUnreadable', "The firmware {0} of \"{1}.{2}\" cannot be read: {3}", chip.firmware, board.object, chip.part, getErrorMessage(error)));
					}
					return;
				}
			}
			// The file the chip's EEPROM is written from goes to the worker as it is, which reads it by the chip's kind (D212).
			let eeprom: { readonly name: string; readonly content: Uint8Array } | undefined;
			if (eepromFile && chip?.eeprom !== undefined) {
				try {
					const content = await this.view.fileService.readFile(eepromFile, { limits: { size: FIRMWARE_MAX_BYTES } });
					if (replaced()) {
						return;
					}
					eeprom = { name: chip.eeprom, content: content.value.buffer };
				} catch (error) {
					if (!replaced()) {
						refuse(toFileOperationResult(error) === FileOperationResult.FILE_NOT_FOUND
							? localize('basehalf.world.run.eepromMissing', "The EEPROM's file {0} of \"{1}.{2}\" cannot be read: there is no such file.", chip.eeprom, board.object, chip.part)
							: localize('basehalf.world.run.eepromUnreadable', "The EEPROM's file {0} of \"{1}.{2}\" cannot be read: {3}", chip.eeprom, board.object, chip.part, getErrorMessage(error)));
					}
					return;
				}
			}
			// The netlists go to the worker as the text of their files; it says of one that is not there, or cannot be run, what the command says.
			const texts: Record<string, BaseHalfBoardNetlistFile> = {};
			for (const { netlist, file } of netlists) {
				try {
					texts[netlist] = { text: (await this.view.fileService.readFile(file, { limits: { size: NETLIST_MAX_BYTES } })).value.toString() };
				} catch (error) {
					texts[netlist] = toFileOperationResult(error) === FileOperationResult.FILE_NOT_FOUND ? {} : { why: getErrorMessage(error).replace(/\.$/, '') };
				}
				if (replaced()) {
					return;
				}
			}
			const shared = read.boardShared?.get(board.path);
			given.push({ object: board.object, file: board.file, text: board.text, ...(shared ? { shared } : {}), ...(bytes ? { firmware: bytes } : {}), ...(netlists.length > 0 ? { netlists: texts } : {}), ...(eeprom ? { eeprom } : {}) });
		}
		if (replaced()) {
			return;
		}
		// The solids of the run's bodies as the kernel measures them, which the physics weighs them by (D220).
		let solids: Awaited<ReturnType<BaseHalfWorldView['buildSolids']>>;
		try {
			solids = await this.view.buildSolids(posed.world, read);
		} catch (error) {
			if (!replaced()) {
				refuse(getErrorMessage(error));
			}
			return;
		}
		if (replaced()) {
			return;
		}
		// The bodies of the run: each object's triangles where the view has it now, which the physics starts from (D193).
		const moves = this.view.shownMoves();
		this.movesAtRun = [...moves];
		const meshes: IBaseHalfWorldRunMeshData[] = [];
		const objects = this.view.shownObjects();
		this.view.shownMeshes().forEach((mesh, index) => {
			const object = objects[index];
			if (!mesh || !object) {
				return;
			}
			const move = moves[index];
			const positions = new Float32Array(mesh.positions.length);
			for (let corner = 0; corner < positions.length; corner += 3) {
				const point = move ? applyBaseHalfWorldMatrix(move, [mesh.positions[corner], mesh.positions[corner + 1], mesh.positions[corner + 2]]) : [mesh.positions[corner], mesh.positions[corner + 1], mesh.positions[corner + 2]];
				positions[corner] = point[0];
				positions[corner + 1] = point[1];
				positions[corner + 2] = point[2];
			}
			const solid = solids?.get(object.name);
			meshes.push({ object: object.name, positions, triangles: mesh.triangles.slice(), ...object.density !== undefined ? { density: object.density } : {}, ...solid ? { solid } : {} });
		});
		let began = false;
		this.run = this.runService.run({ world: posed.world, boards: given, meshes }, {
			started: run => {
				if (!replaced()) {
					began = true;
					this.started(run);
				}
			},
			frame: frame => {
				if (!replaced()) {
					this.frame(frame);
				}
			},
			ended: message => {
				if (replaced()) {
					return;
				}
				this.run = undefined;
				if (began) {
					// The worker ended or the engine failed: nothing runs any more, and the control is Run again.
					this.stop();
					this.line = localize('basehalf.world.run.ended', "The run ended: {0}", message);
				} else {
					// The run cannot begin with these files: it starts with the next change of one of them.
					this.line = message;
				}
				this.view.showProblems();
			}
		});
	}

	/** Takes the run out of the worker, with what the view shows of a world that runs: a held control is let go, and the lights go out. */
	private dropRun(): void {
		this.pull.letGo();
		this.byHand = new Set();
		this.view.stageElement.classList.remove('over-loose');
		this.run?.dispose();
		this.run = undefined;
		if (this.pressed !== undefined) {
			this.pressed = undefined;
			this.view.scene?.setPressed(undefined);
			this.view.root.removeAttribute('data-world-pressed');
		}
		this.view.stageElement.classList.remove('over-control');
		if (this.lights.size > 0) {
			this.lights.clear();
			this.showLights();
		}
		// A panel goes dark with its run: its face shows its own colour again (D207).
		if (this.shownDisplays.size > 0) {
			this.shownDisplays.clear();
			this.showDisplays();
		}
		this.numbers = [];
		this.showNumbers();
		this.bodies = [];
		this.showHeats();
		if (this.state === 'running') {
			this.setState(this.wanted ? 'waiting' : 'off');
		}
		this.showPorts();
	}

	/** What a run left in the strip goes: its findings, its line, and what the boards sent. */
	private forgetLeft(): void {
		this.findings = [];
		this.line = undefined;
		this.sentLines.length = 0;
		for (const port of this.ports.splice(0)) {
			port.store.dispose();
			port.element.remove();
		}
		this.showPorts();
	}

	private started(run: IBaseHalfWorldRunStartedData): void {
		this.boards = run.boards;
		this.bodies = run.bodies;
		// The bodies each frame's poses place, by their places in the view (D193).
		const objects = this.view.shownObjects();
		this.movingBodies = run.moving.map(name => objects.findIndex(object => object.name === name));
		this.byHand = new Set(run.byHand.map(name => objects.findIndex(object => object.name === name)).filter(body => body >= 0));
		this.air = run.air;
		this.setState('running');
		this.view.controls.setRunTime(baseHalfBoardRunTimeText(0, 0));
		this.view.root.setAttribute('data-world-run-time', '0 0');
		this.findings.push(...run.findings);
		this.numbers = [...run.numbers];
		this.showNumbers();
		// Every port of each board's microcontroller has its field from the start (D189): a firmware that waits for a command has sent nothing yet, on any of them.
		for (const board of run.boards) {
			const chip = board.chip;
			if (!chip) {
				continue;
			}
			for (const port of baseHalfWorldSerialPorts(chip.is)) {
				this.portOf(board.object, chip.part, port);
			}
		}
		this.showPorts();
		this.view.showProblems();
	}

	private frame(frame: IBaseHalfWorldRunFrameData): void {
		this.view.controls.setRunTime(baseHalfBoardRunTimeText(frame.time, frame.behind));
		// What a check of the window reads: the world's time, and how far it is behind.
		this.view.root.setAttribute('data-world-run-time', `${frame.time} ${frame.behind}`);
		const joints = Object.entries(frame.joints);
		if (joints.length > 0) {
			// All at once, for the sliders; the bodies are where the physics has them.
			this.view.joints.values.set(new Map(joints));
		}
		// Each moving body where the run's physics has it: its move from where it stood at Run, after that (D193).
		if (frame.poses) {
			const moves = [...this.movesAtRun];
			this.movingBodies.forEach((body, index) => {
				if (body >= 0) {
					moves[body] = baseHalfWorldMatrixAfter(this.movesAtRun[body], frame.poses!.subarray(index * 12, index * 12 + 12));
				}
			});
			this.view.joints.setRunMoves(moves);
			// The line of a hand that pulls starts at its body, which moved.
			this.pull.show();
		}
		if (frame.hand !== undefined) {
			this.pull.given(frame.hand);
		}
		let lit = false;
		for (const [board, lights] of Object.entries(frame.lights)) {
			for (const [part, strength] of Object.entries(lights)) {
				lit = true;
				let ofBoard = this.lights.get(board);
				if (strength > 0) {
					if (!ofBoard) {
						this.lights.set(board, ofBoard = new Map());
					}
					ofBoard.set(part, strength);
				} else {
					ofBoard?.delete(part);
					if (ofBoard?.size === 0) {
						this.lights.delete(board);
					}
				}
			}
		}
		if (lit) {
			this.showLights();
		}
		// The pages of each display's panel that changed (D207).
		if (frame.displays) {
			for (const [board, displays] of Object.entries(frame.displays)) {
				for (const [part, told] of Object.entries(displays)) {
					const key = `${board}.${part}`;
					this.shownDisplays.set(key, baseHalfBoardApplyDisplay(this.shownDisplays.get(key), told));
				}
			}
			this.showDisplays();
		}
		for (const sent of frame.serial) {
			const board = this.boards.find(each => each.object === sent.board);
			const chip = board?.chip;
			const port = chip ? baseHalfWorldSerialPorts(chip.is).find(each => `${chip.part}.${each.out}` === sent.pin) : undefined;
			if (chip && port) {
				const entry = this.portOf(sent.board, chip.part, port);
				entry.baud = sent.baud;
				this.addText(entry, sent);
			}
		}
		if (frame.serial.length > 0) {
			this.showPorts();
		}
		if (frame.findings.length > 0) {
			this.findings.push(...frame.findings);
			this.view.showProblems();
		}
		if (frame.numbers.length > 0) {
			this.numbers = this.numbers.map(number => frame.numbers.find(each => each.of === number.of && each.kind === number.kind) ?? number);
			this.showNumbers();
		}
		// What was sent of a file to a port, as the worker tells it (D190).
		for (const stream of frame.streams ?? []) {
			const port = this.ports.find(entry => entry.board === stream.board && entry.receiving === stream.pin);
			if (port?.sent) {
				const ended = !port.sent.stream?.ended && stream.ended === 'answered';
				port.sent.stream = stream;
				this.showSent(port);
				if (ended) {
					status(port.status.textContent ?? '');
				}
			}
		}
		// What each trail grew by is added to what it has, and nothing told before is drawn anew.
		const grown = Object.entries(frame.trails);
		let filled = false;
		for (const [name, trail] of grown) {
			const drawn = this.trailOf(name);
			const full = drawn.kept >= BASEHALF_WORLD_TRAIL_KEPT_MOST;
			drawn.grow(trail.kept, trail.open);
			filled ||= !full && drawn.kept >= BASEHALF_WORLD_TRAIL_KEPT_MOST;
		}
		if (grown.length > 0) {
			this.showTrails();
		}
		// A trail that has as many points as a trail is drawn with is said in a quiet line: the run goes on without it.
		if (filled) {
			this.view.showProblems();
		}
	}

	/** A hand set joints that no drive moves: while the world runs, the run takes them at once. */
	setByHand(values: ReadonlyMap<string, number>): void {
		if (this.state === 'running') {
			this.run?.set(values);
		}
	}

	// --- the lines of the strip

	/**
	 * What a run adds to the strip, after the lines of what did not build and
	 * of shared space: why a run cannot begin, whole; a line for each finding,
	 * which selects its board; and, while the world runs, a quiet line for each
	 * board whose lights have no body, and for each object moved by its
	 * placement alone.
	 */
	lines(): IBaseHalfWorldRunLine[] {
		const lines: IBaseHalfWorldRunLine[] = [];
		if (this.line !== undefined) {
			lines.push({ text: this.line, whole: true });
		}
		for (const finding of this.findings) {
			lines.push(baseHalfWorldRunFindingLine(finding));
		}
		if (this.state === 'running') {
			for (const board of this.boards) {
				// A light that a lamp of the world shows is drawn there.
				const bodiless = board.lights.filter(light => !this.lightPlace(board.object, light) && !this.lamps.has(`${board.object}.${light}`));
				if (bodiless.length > 0) {
					lines.push({ text: baseHalfWorldBodilessLightsLine(board.object, bodiless), object: board.object, quiet: true });
				}
			}
			for (const object of this.view.joints.remade) {
				lines.push({ text: baseHalfWorldPlacedLine(object), object, quiet: true });
			}
			for (const [name, trail] of this.trails) {
				if (trail.kept >= BASEHALF_WORLD_TRAIL_KEPT_MOST) {
					lines.push({ text: baseHalfWorldFullTrailLine(name, BASEHALF_WORLD_TRAIL_KEPT_MOST), quiet: true });
				}
			}
			// An object that shows a body without `most` has nothing to draw its heat against (D189).
			for (const [object, body] of this.heats) {
				const known = this.bodies.find(each => each.of === body);
				if (known && known.most === undefined) {
					lines.push({ text: baseHalfWorldUnmeasuredHeatLine(object, body), object, quiet: true });
				}
			}
		}
		return lines;
	}

	// --- heat and trails (D189)

	/**
	 * The objects that show a body, drawn toward the colour of heat by the
	 * share of the way from the air to the body's `most` that its temperature
	 * has come, while the world runs; in their own colour otherwise.
	 */
	private showHeats(): void {
		const heats: IBaseHalfWorldSceneHeat[] = [];
		const told: string[] = [];
		if (this.state === 'running') {
			for (const [object, body] of this.heats) {
				const celsius = this.numbers.find(number => number.kind === 'celsius' && number.of === body)?.value;
				const share = celsius === undefined ? undefined : baseHalfWorldHeatShare(celsius, this.air, this.bodies.find(each => each.of === body)?.most);
				const place = this.view.objects.findIndex(each => each.name === object);
				if (share !== undefined && place >= 0) {
					heats.push({ body: place, share });
					told.push(`${object}:${Math.round(share * 100) / 100}`);
				}
			}
		}
		const shown = told.join(' ');
		if (shown === this.heatsShown) {
			return;
		}
		this.heatsShown = shown;
		this.view.scene?.setHeats(heats);
		if (shown) {
			this.view.root.setAttribute('data-world-heats', shown);
		} else {
			this.view.root.removeAttribute('data-world-heats');
		}
		this.view.requestDraw();
	}

	/** The trail of a name, made where there is none. */
	private trailOf(name: string): BaseHalfWorldDrawnTrail {
		let trail = this.trails.get(name);
		if (!trail) {
			trail = new BaseHalfWorldDrawnTrail();
			this.trails.set(name, trail);
		}
		return trail;
	}

	/**
	 * Where a trail made on an object is drawn (D190): through that object's
	 * placement at the values the joints stand at in the view, so that it moves
	 * with the object; nothing for a trail in the world's coordinates.
	 */
	private placeOf(name: string): BaseHalfWorldMatrix | undefined {
		const on = this.trailOn.get(name);
		const world = this.world;
		if (!on || !world) {
			return undefined;
		}
		try {
			return baseHalfWorldWrittenPlaceMatrix(on.placement, baseHalfWorldValueAt(world, this.view.joints.values.movedValues()));
		} catch {
			// Values with which the placement cannot be worked out leave the trail where the file has the object.
			return baseHalfWorldWrittenPlaceMatrix(on.placement, baseHalfWorldValueAt(world, new Map()));
		}
	}

	/** The trails as the scene draws them, which takes again only what changed of each, and what a check of the window reads of them. */
	private showTrails(): void {
		// Each trail in the colour the build that named it gave it, and one made on an object where that object stands (D190).
		this.view.scene?.setTrails([...this.trails].map(([name, trail]) => {
			const place = this.placeOf(name);
			return { points: trail.points, count: trail.count, changed: trail.changed, color: this.trailColors.get(name) ?? baseHalfWorldColor(undefined), ...place ? { place } : {} };
		}));
		for (const trail of this.trails.values()) {
			trail.taken();
		}
		const round = (value: number) => Math.round(value * 1000) / 1000;
		const told = [...this.trails].flatMap(([name, trail]) => {
			const box = trail.box;
			return box ? [`${name} ${trail.count} ${trail.polylines} ${box.min.map(round).join(',')} ${box.max.map(round).join(',')}`] : [];
		});
		if (told.length > 0) {
			this.view.root.setAttribute('data-world-trails', told.join(' '));
		} else {
			this.view.root.removeAttribute('data-world-trails');
		}
		this.view.requestDraw();
	}

	/** The pose of the joints changed: a trail made on an object moves with it (D190). */
	posed(): void {
		if ([...this.trails.keys()].some(name => this.trailOn.get(name))) {
			this.showTrails();
		}
	}

	/** The boxes of the trails drawn where they are drawn, which the eye stands beyond, as it stands beyond the bodies. */
	get trailBoxes(): readonly { readonly min: readonly [number, number, number]; readonly max: readonly [number, number, number] }[] {
		return [...this.trails].flatMap(([name, trail]) => {
			const box = trail.box;
			const place = box && this.placeOf(name);
			if (!box || !place) {
				return box ? [box] : [];
			}
			// The box of the eight corners where the placement puts them.
			const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(corner => applyBaseHalfWorldMatrix(place, [corner & 1 ? box.max[0] : box.min[0], corner & 2 ? box.max[1] : box.min[1], corner & 4 ? box.max[2] : box.min[2]]));
			const min = [0, 1, 2].map(axis => Math.min(...corners.map(point => point[axis]))) as [number, number, number];
			const max = [0, 1, 2].map(axis => Math.max(...corners.map(point => point[axis]))) as [number, number, number];
			return [{ min, max }];
		});
	}

	/** The trails go: the world is put back as the file has it. Answers whether one was drawn. */
	clearTrails(): boolean {
		const drawn = [...this.trails.values()].some(trail => trail.count > 0);
		for (const trail of this.trails.values()) {
			trail.clear();
		}
		this.showTrails();
		return drawn;
	}

	/** A hand put a joint back where the file has it by its Reset: the trails go where a drive moves it, as the run's pose goes. */
	jointReset(name: string): void {
		if (baseHalfWorldDrivenJoints(this.world).has(name)) {
			this.clearTrails();
		}
	}

	// --- the lights

	/**
	 * Where a light is drawn: the faces of a light's part on its board's body,
	 * or, with `part` left out, the whole body of a lamp of the world; with the
	 * middle and the reach of what gives light. Nothing for a part or an
	 * object that has no body.
	 */
	private lightPlace(object: string, part?: string): { readonly body: number; readonly faces: readonly number[]; readonly middle: [number, number, number]; readonly reach: number } | undefined {
		const key = `${object}\n${part ?? ''}`;
		if (!this.lightPlaces.has(key)) {
			const body = this.view.objects.findIndex(candidate => candidate.name === object);
			const shown = this.view.objects[body];
			const mesh = this.view.meshes[body];
			const faces = !shown ? [] : part !== undefined ? baseHalfWorldPartFaces(shown, part) : shown.faces.map((_, index) => index);
			const box = mesh && faces.length > 0 ? baseHalfWorldFacesBox(mesh, faces) : undefined;
			this.lightPlaces.set(key, box ? { body, faces, middle: [...box.middle], reach: box.reach } : undefined);
		}
		return this.lightPlaces.get(key);
	}

	/** Where a panel lies on the face of an object that shows it, worked out once for a build (D207). */
	private displayPlace(screen: IBaseHalfWorldDisplay, rows: number): { readonly body: number; readonly corners: readonly [BaseHalfWorldVec3, BaseHalfWorldVec3, BaseHalfWorldVec3] } | undefined {
		const key = `${screen.object}\n${screen.face}\n${rows}`;
		if (!this.displayPlaces.has(key)) {
			const body = this.view.objects.findIndex(candidate => candidate.name === screen.object);
			const shown = this.view.objects[body];
			const mesh = this.view.meshes[body];
			// A face's name as the view has it, `shell#2.+z`, read back into its step, its copy, and what it is in the step.
			const faces = shown ? shown.faces.flatMap((text, index) => {
				const parts = /^([A-Za-z][A-Za-z0-9_-]*)(?:#([1-9][0-9]*))?(?:\.(.+))?$/.exec(text);
				return parts && baseHalfWorldFaceNameMatches(screen.face, { step: parts[1], copy: parts[2] ? Number(parts[2]) : 1, face: parts[3] ?? '' }) ? [index] : [];
			}) : [];
			const corners = mesh && faces.length > 0 ? baseHalfWorldDisplayPlace(mesh, faces, { columns: BASEHALF_BOARD_DISPLAY_PAGE, rows }, screen) : undefined;
			this.displayPlaces.set(key, corners ? { body, corners } : undefined);
		}
		return this.displayPlaces.get(key);
	}

	/** Each display's panel drawn on the faces that show it, and what a check of the window reads of them (D207). */
	private showDisplays(): void {
		const drawn: IBaseHalfWorldSceneDisplay[] = [];
		const told: string[] = [];
		for (const screen of this.screens) {
			const shown = this.shownDisplays.get(`${screen.part.object}.${screen.part.part}`);
			const place = shown ? this.displayPlace(screen, shown.rows) : undefined;
			if (shown && place) {
				drawn.push({ body: place.body, corners: place.corners, shown });
				told.push(`${screen.object}:${screen.part.object}.${screen.part.part}:${baseHalfBoardShownPixels(shown)}`);
			}
		}
		this.view.scene?.setDisplays(drawn);
		if (told.length > 0) {
			this.view.root.setAttribute('data-world-displays', told.join(' '));
		} else {
			this.view.root.removeAttribute('data-world-displays');
		}
		this.view.requestDraw();
	}

	/** The lights that are lit, drawn on their bodies, and what a check of the window reads of them. */
	private showLights(): void {
		const drawn: IBaseHalfWorldSceneLight[] = [];
		const told: string[] = [];
		for (const [board, lights] of this.lights) {
			for (const [part, strength] of lights) {
				told.push(`${board}.${part}:${strength}`);
				const place = this.lightPlace(board, part);
				if (place) {
					drawn.push({ ...place, strength });
				}
				// Each lamp of the world that shows the light is lit with it, in its own colour.
				for (const lamp of this.lamps.get(`${board}.${part}`) ?? []) {
					const shown = this.lightPlace(lamp);
					if (shown) {
						drawn.push({ ...shown, strength, own: true });
					}
				}
			}
		}
		this.drawn = drawn;
		this.view.scene?.setLights(drawn);
		if (told.length > 0) {
			this.view.root.setAttribute('data-world-lights', told.join(' '));
		} else {
			this.view.root.removeAttribute('data-world-lights');
		}
		this.view.requestDraw();
	}

	/** Whether a light is drawn now, whose glow the view asks to be seen at each picture. */
	get glowing(): boolean {
		return this.drawn.length > 0;
	}

	/**
	 * Whether the middle of each light that is drawn is seen from the eye, as
	 * the view's own pointing finds it: what a click there would meet is a face
	 * of the light. So a glow is not drawn through what hides its light. It is
	 * asked again when the lights, the look, or what is hidden, seen through,
	 * or cut change (`looking` says the last three), and while the bodies only
	 * move, at most every tenth of a second.
	 */
	glowsSeen(now: number, looking: string): boolean[] {
		const look = this.view.look;
		if (!look) {
			return [];
		}
		if (this.seen && this.seen.of === this.drawn && this.seen.look === look && this.seen.looking === looking && now - this.seen.at < GLOWS_SEEN_MS) {
			return this.seen.seen;
		}
		const moves = this.view.shownMoves();
		const seen = this.drawn.map(light => {
			const move = moves[light.body];
			const middle = baseHalfWorldPointInView(look, this.view.size, move ? applyBaseHalfWorldMatrix(move, light.middle) : light.middle);
			// A light that is not before the eye is not seen.
			const hit = middle && this.view.pick(middle);
			return !!hit && hit.body === light.body && light.faces.includes(hit.face);
		});
		this.seen = { at: now, of: this.drawn, look, looking, seen };
		return seen;
	}

	// --- a control

	/** The control whose body lies under a place of the view, while the world runs. */
	private controlAt(at: IBaseHalfWorldViewPoint): { readonly object: string; readonly body: number } | undefined {
		if (this.state !== 'running' || !this.run || this.controls.size === 0) {
			return undefined;
		}
		const hit = this.view.pick(at);
		const object = hit ? this.view.shownObjects()[hit.body]?.name : undefined;
		return hit && object !== undefined && this.controls.has(object) ? { object, body: hit.body } : undefined;
	}

	/** The body that a person's hand can take under a place of the view, while the world runs (D217): one that lies loose or moves on a joint, and is no control. */
	private looseAt(at: IBaseHalfWorldViewPoint): { readonly object: string; readonly body: number; readonly built: BaseHalfWorldVec3 } | undefined {
		if (this.state !== 'running' || !this.run || this.byHand.size === 0) {
			return undefined;
		}
		const hit = this.view.pick(at);
		const object = hit ? this.view.shownObjects()[hit.body]?.name : undefined;
		return hit && object !== undefined && this.byHand.has(hit.body) && !this.controls.has(object) ? { object, body: hit.body, built: hit.builtPoint } : undefined;
	}

	/** The pointer moved over the view: a hand over a control while the world runs, and an open hand over a body it can take. */
	hover(at: IBaseHalfWorldViewPoint): void {
		const control = this.controlAt(at) !== undefined;
		this.view.stageElement.classList.toggle('over-control', control);
		this.view.stageElement.classList.toggle('over-loose', !control && this.looseAt(at) !== undefined);
	}

	/**
	 * The main button went down: on the body of a control of a world that
	 * runs, it presses the control's part and selects nothing. Letting go of
	 * the button, wherever the pointer is, lets it go; a pointer that leaves
	 * the body holds it still, as the body may move from under the pointer.
	 */
	press(at: IBaseHalfWorldViewPoint): IBaseHalfWorldViewGrab | undefined {
		const control = this.controlAt(at);
		const run = this.run;
		if (!control || !run) {
			// On a body that lies loose or moves on a joint, a hand takes it there and pulls it (D217).
			const loose = run ? this.looseAt(at) : undefined;
			return loose && run ? this.pull.take(run, loose.object, loose.body, loose.built, this.movesAtRun[loose.body], at) : undefined;
		}
		this.view.host.noteUserInteraction();
		const set = (down: boolean) => {
			// A run that started again meanwhile has no control down.
			if (this.run !== run || (this.pressed === control.object) === down) {
				return;
			}
			run.press(control.object, down);
			this.pressed = down ? control.object : undefined;
			this.view.scene?.setPressed(down ? control.body : undefined);
			if (down) {
				this.view.root.setAttribute('data-world-pressed', control.object);
			} else {
				this.view.root.removeAttribute('data-world-pressed');
			}
			this.view.requestDraw();
		};
		set(true);
		return {
			move: () => undefined,
			end: () => set(false)
		};
	}

	// --- the numbers of the run

	/** The rows of the numbers of the run at the top of the panel, while the world runs; a body's has a flame while a heater of it is on. */
	private showNumbers(): void {
		const shown = this.state === 'running' && this.numbers.length > 0;
		this.panel.classList.toggle('hidden', !shown);
		if (!shown) {
			clearNode(this.rows);
			this.showHeats();
			return;
		}
		const rows = [...this.rows.children] as HTMLElement[];
		this.numbers.forEach((number, index) => {
			let row = rows[index];
			if (!row || row.getAttribute('data-of') !== `${number.kind} ${number.of}`) {
				row = $('.basehalf-world-view-run-row');
				row.setAttribute('role', 'listitem');
				row.setAttribute('data-of', `${number.kind} ${number.of}`);
				append(row, $('span.basehalf-world-view-run-name')).textContent = number.of;
				if (number.kind === 'celsius') {
					// The flame keeps its room while it is not shown, so that the figure stands still as a heater switches.
					const flame = append(row, $(`span.basehalf-world-view-run-heater${ThemeIcon.asCSSSelector(Codicon.flame)}`));
					flame.setAttribute('aria-hidden', 'true');
					this.flames.set(row, flame);
				}
				append(row, $('span.basehalf-world-view-run-value'));
				this.rows.insertBefore(row, rows[index] ?? null);
				rows.splice(index, 0, row);
			}
			const value = row.lastElementChild as HTMLElement;
			const text = baseHalfWorldRunNumberText(number);
			if (value.textContent !== text) {
				value.textContent = text;
			}
			if (number.kind === 'celsius') {
				const on = number.on === true;
				this.flames.get(row)?.classList.toggle('on', on);
				const label = on ? localize('basehalf.world.run.heaterOn', "{0} {1}, heater on", number.of, text) : `${number.of} ${text}`;
				if (row.getAttribute('aria-label') !== label) {
					row.setAttribute('aria-label', label);
				}
			}
		});
		while (this.rows.children.length > this.numbers.length) {
			this.rows.lastElementChild?.remove();
		}
		this.showHeats();
	}

	// --- the serial ports

	/** The entry of a port of a board, made where there is none: in the order of the boards and of the ports first sending. */
	private portOf(board: string, chip: string, port: IBaseHalfWorldSerialPort): IPortEntry {
		const out = `${chip}.${port.out}`;
		const found = this.ports.find(entry => entry.board === board && entry.out === out);
		if (found) {
			return found;
		}
		const store = new DisposableStore();
		const element = $('.basehalf-world-view-serial');
		element.setAttribute('data-board', board);
		element.setAttribute('data-pin', out);
		// A port that has sent nothing stands on one line, its label and its field side by side.
		element.classList.add('quiet');
		const label = append(element, $('.basehalf-world-view-serial-label'));
		const text = append(element, $('pre.basehalf-world-view-serial-text.hidden'));
		text.tabIndex = 0;
		// The field, and beside it the button that sends a file a line at a time (D190).
		const sending = append(element, $('.basehalf-world-view-serial-send'));
		const field = append(sending, $<HTMLInputElement>('input.basehalf-world-view-serial-field'));
		field.type = 'text';
		field.spellcheck = false;
		field.autocomplete = 'off';
		field.placeholder = localize('basehalf.world.run.sendTo', "Send to {0}.{1}", chip, port.in);
		field.setAttribute('aria-label', localize('basehalf.world.run.sendToBoard', "Send text to {0} at {1}.{2}", board, chip, port.in));
		field.setAttribute('data-testid', 'world-serial-field');
		const file = append(sending, $<HTMLButtonElement>('button.basehalf-world-view-serial-file'));
		file.type = 'button';
		file.setAttribute('data-testid', 'world-serial-file');
		const status = append(element, $('.basehalf-world-view-serial-status.hidden'));
		status.setAttribute('data-testid', 'world-serial-status');
		const problem = append(element, $('.basehalf-world-view-serial-problem.hidden'));
		problem.setAttribute('role', 'alert');
		const entry: IPortEntry = { board, out, in: port.in, receiving: `${chip}.${port.in}`, element, label, text, sending, field, file, status, problem, store, baud: undefined, kept: '', recalled: -1, typed: '', sent: undefined };
		this.showFileButton(entry);
		store.add(addDisposableListener(field, 'keydown', (event: KeyboardEvent) => this.onFieldKey(entry, event)));
		store.add(addDisposableListener(file, 'click', () => void this.onFile(entry)));
		store.add(addDisposableListener(field, 'input', () => {
			entry.recalled = -1;
			this.setProblem(entry, undefined);
		}));
		// The lines are the boards' in their order, and the ports of a board in the order they first sent.
		const order = this.boards.findIndex(each => each.object === board);
		const before = this.ports.findIndex(other => this.boards.findIndex(each => each.object === other.board) > order);
		if (before < 0) {
			this.ports.push(entry);
			this.serialBox.appendChild(element);
		} else {
			this.ports.splice(before, 0, entry);
			this.serialBox.insertBefore(element, this.ports[before + 1].element);
		}
		return entry;
	}

	/** What a port sent since: the text stays at its end as it grows, unless it was scrolled up. */
	private addText(entry: IPortEntry, sent: IBaseHalfBoardSerialLine): void {
		entry.kept = addBaseHalfBoardSerial([{ pin: entry.out, baud: sent.baud, text: entry.kept }], [{ pin: entry.out, baud: sent.baud, text: sent.text }])[0].text;
		const shown = baseHalfBoardSerialShown(entry.kept);
		if (entry.text.textContent !== shown) {
			const atEnd = entry.text.scrollTop + entry.text.clientHeight >= entry.text.scrollHeight - 4;
			entry.text.textContent = shown;
			entry.text.classList.remove('hidden');
			entry.element.classList.remove('quiet');
			if (atEnd) {
				entry.text.scrollTop = entry.text.scrollHeight;
			}
		}
	}

	/** The entries of the ports: each with its label, and its field while the world runs. */
	private showPorts(): void {
		for (const entry of this.ports) {
			const label = baseHalfWorldSerialLabel(entry.board, entry.out, entry.baud);
			if (entry.label.textContent !== label) {
				entry.label.textContent = label;
			}
			const sending = this.state === 'running';
			if (!sending && this.hasKeyboard && entry.element.contains(entry.field.ownerDocument.activeElement)) {
				// The field goes with the run: the world takes the keyboard.
				this.view.focus();
			}
			// The field and its button go with the run; what was sent of a file stays (D190).
			entry.sending.classList.toggle('hidden', !sending);
			entry.field.classList.toggle('hidden', !sending);
			if (!sending) {
				this.setProblem(entry, undefined);
			}
			this.showFileButton(entry);
			// A port that has neither text nor a field shows nothing.
			entry.element.classList.toggle('hidden', !sending && entry.text.classList.contains('hidden') && entry.status.classList.contains('hidden'));
		}
		this.serialBox.classList.toggle('hidden', !this.ports.some(entry => !entry.element.classList.contains('hidden')));
		this.view.showStrip();
	}

	/** The button beside a port's field: it sends a file, or stops the file that is being sent (D190). */
	private showFileButton(entry: IPortEntry): void {
		const going = !!entry.sent?.stream && !entry.sent.stream.ended || (!!entry.sent && !entry.sent.stream);
		const label = going ? localize('basehalf.world.run.stopSending', "Stop Sending") : localize('basehalf.world.run.sendFile', "Send File\u2026");
		if (entry.file.textContent !== label) {
			entry.file.textContent = label;
			entry.file.setAttribute('aria-label', going
				? localize('basehalf.world.run.stopSendingTo', "Stop sending the file to {0} at {1}", entry.board, entry.receiving)
				: localize('basehalf.world.run.sendFileTo', "Send a file to {0} at {1}, a line after each ok", entry.board, entry.receiving));
		}
		entry.file.classList.toggle('going', going);
	}

	/** What was sent of a file to a port, on the line under its field (D190). */
	private showSent(entry: IPortEntry): void {
		const sent = entry.sent;
		const line = sent ? baseHalfWorldStreamLine(sent.file, sent.stream ?? { sent: 0, lines: 0 }) : '';
		if (entry.status.textContent !== line) {
			entry.status.textContent = line;
		}
		entry.status.classList.toggle('hidden', line === '');
		entry.element.classList.toggle('quiet', entry.text.classList.contains('hidden') && line === '');
		this.showFileButton(entry);
	}

	/**
	 * The button beside a port's field (docs/specs/world-running.md, "A file
	 * sent to a port", D190): while a file is being sent it stops it; else it
	 * opens the dialog of files at the world's folder, reads the file picked,
	 * and sends its lines to the port one at a time, each after the board
	 * answers with a line that begins with `ok`. A file that cannot be sent is
	 * said under the field, and nothing of it goes.
	 */
	private async onFile(entry: IPortEntry): Promise<void> {
		const run = this.run;
		if (this.state !== 'running' || !run) {
			return;
		}
		this.view.host.noteUserInteraction();
		const stream = entry.sent?.stream;
		if (entry.sent && (!stream || !stream.ended)) {
			run.stopStream(entry.board, entry.in);
			return;
		}
		const resource = this.view.resource;
		const picked = await this.fileDialogService.showOpenDialog({
			canSelectFiles: true, canSelectFolders: false, canSelectMany: false,
			title: localize('basehalf.world.run.sendFileTitle', "Send a File to {0} at {1}", entry.board, entry.receiving),
			openLabel: localize('basehalf.world.run.sendFileOpen', "Send"),
			...resource ? { defaultUri: dirname(resource) } : {}
		});
		const uri = picked?.[0];
		if (!uri || this.run !== run || this.state !== 'running') {
			return;
		}
		let text: string;
		try {
			text = (await this.view.fileService.readFile(uri, { limits: { size: BASEHALF_BOARD_SERIAL_FILE_MOST } })).value.toString();
		} catch (error) {
			if (this.run === run) {
				this.setProblem(entry, toFileOperationResult(error) === FileOperationResult.FILE_TOO_LARGE
					? localize('basehalf.world.run.fileLarge', "{0} has more than the 16 MiB that is sent to a port.", basename(uri))
					: localize('basehalf.world.run.fileUnread', "{0} cannot be read: {1}", basename(uri), getErrorMessage(error)));
			}
			return;
		}
		if (this.run !== run || this.state !== 'running') {
			return;
		}
		const wide = baseHalfBoardWideCharacter(text);
		if (wide !== undefined) {
			this.setProblem(entry, localize('basehalf.world.run.fileWide', "Each character is sent as one byte, and \"{0}\" in {1} has a code above 255.", wide, basename(uri)));
			return;
		}
		this.setProblem(entry, undefined);
		const lines = baseHalfBoardSerialLines(text);
		run.stream(entry.board, entry.in, lines, 'ok', basename(uri));
		entry.sent = { file: basename(uri), stream: { board: entry.board, pin: entry.receiving, sent: 0, lines: lines.length } };
		this.showSent(entry);
	}

	private setProblem(entry: IPortEntry, problem: string | undefined): void {
		entry.problem.textContent = problem ?? '';
		entry.problem.classList.toggle('hidden', problem === undefined);
		entry.field.classList.toggle('refused', problem !== undefined);
		entry.field.setAttribute('aria-invalid', String(problem !== undefined));
	}

	/**
	 * The keys of a field of a port: Enter sends what it holds and a line
	 * feed, the arrow keys up and down put the lines sent before back in it,
	 * and Escape gives the keyboard to the world.
	 */
	private onFieldKey(entry: IPortEntry, event: KeyboardEvent): void {
		if (event.isComposing) {
			return;
		}
		const keep = () => {
			event.preventDefault();
			event.stopPropagation();
		};
		if (event.key === 'Enter') {
			keep();
			const text = entry.field.value;
			const problem = baseHalfWorldSendProblem(text);
			if (problem !== undefined) {
				this.setProblem(entry, problem);
				return;
			}
			if (this.state !== 'running' || !this.run) {
				return;
			}
			this.view.host.noteUserInteraction();
			this.run.send(entry.board, `${text}\n`, entry.in);
			if (text.length > 0 && this.sentLines.at(-1) !== text) {
				this.sentLines.push(text);
			}
			entry.field.value = '';
			entry.recalled = -1;
			entry.typed = '';
			this.setProblem(entry, undefined);
		} else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
			const lines = this.sentLines;
			if (lines.length === 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
				return;
			}
			keep();
			if (entry.recalled < 0) {
				entry.typed = entry.field.value;
			}
			const next = event.key === 'ArrowUp' ? Math.min(lines.length - 1, entry.recalled + 1) : entry.recalled - 1;
			entry.recalled = Math.max(-1, next);
			entry.field.value = entry.recalled < 0 ? entry.typed : lines[lines.length - 1 - entry.recalled];
			this.setProblem(entry, undefined);
		} else if (event.key === 'Escape') {
			keep();
			this.view.focus();
		}
	}
}
