/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { baseHalfBoardCircuitOf } from '../../../../platform/basehalfBoards/common/basehalfBoardCircuitOf.js';
import type { BaseHalfBoardFootprintLibrary } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { baseHalfBoardElectricalOf } from '../../../../platform/basehalfBoards/common/basehalfBoardRatings.js';
import { readBaseHalfBoard } from '../../../../platform/basehalfBoards/common/basehalfBoardReader.js';
import { type BaseHalfBoardChipMaker, type IBaseHalfBoardRunner, startBaseHalfBoardRun } from '../../../../platform/basehalfBoards/common/basehalfBoardRun.js';
import { BASEHALF_BOARD_NOTHING_TO_RUN, readBaseHalfBoardNetlists } from '../../../../platform/basehalfBoards/common/basehalfBoardRunFiles.js';
import type { BaseHalfBoardRunReply, IBaseHalfBoardRunRequest, IBaseHalfBoardRunSerialData, IBaseHalfBoardRunUnknownData } from './basehalfBoardWorkerProtocol.js';

/**
 * What the window's worker does with a run of a board
 * (docs/specs/board-running.md, "A run in the board view"): it advances the
 * runner in step with real time, in slices between which the worker hears
 * the window, and tells the window what changed. A board runs with its
 * microcontroller's firmware, with the netlists of its own logic, or with
 * both. The worker's bundle takes
 * this module in; a test plays its clock and its timers.
 */

/** What a run reads of the world outside it: the clock, the timers, and the way to the window. */
export interface IBaseHalfBoardRunsHost {
	/** The real time now, in milliseconds from any start. */
	now(): number;
	setTimeout(handler: () => void, milliseconds: number): number;
	clearTimeout(timer: number): void;
	post(reply: BaseHalfBoardRunReply): void;
}

/** The board runs for at most this long at a time, in milliseconds: between two slices the worker hears the window. */
export const BASEHALF_BOARD_RUN_SLICE_MS = 12;
/**
 * Within a slice the clock is looked at after each piece of the board's
 * time. A piece is this long at most, in seconds, and this long at least:
 * it is shorter for a board that takes the machine long, so that a slice
 * ends in time whatever the board's clocks ask.
 */
export const BASEHALF_BOARD_RUN_PIECE = 0.001;
export const BASEHALF_BOARD_RUN_PIECE_LEAST = 0.000001;
/** A piece is meant to take the machine this long at most, in milliseconds: one that took longer is followed by a shorter one. */
export const BASEHALF_BOARD_RUN_PIECE_MS = 2;
/** A board that has caught up rests this long before its next slice, in milliseconds. */
export const BASEHALF_BOARD_RUN_REST_MS = 8;
/** The window is told what changed at most this often, in milliseconds. */
export const BASEHALF_BOARD_RUN_FRAME_MS = 33;
/**
 * The time alone is told when it was not told for this long, in
 * milliseconds. A run is looked at where a slice ends, so the time is told
 * every second or third frame: at least ten times a second, as its tenths
 * are shown.
 */
export const BASEHALF_BOARD_RUN_TIME_MS = 60;
/** A board is at most this far behind, in seconds: time beyond it is not made up. */
export const BASEHALF_BOARD_RUN_BEHIND_MOST = 2;
/**
 * An output of logic that has not been known for longer than this, in
 * seconds of the board's time, is said to the window: one that is unknown
 * for a moment between two edges is not.
 */
export const BASEHALF_BOARD_RUN_UNKNOWN_AFTER = 0.5;
/** The most characters of a serial line that are kept, the newest. */
export const BASEHALF_BOARD_RUN_SERIAL_MOST = 8000;
/** A light that came on this often between two tellings is one the eye does not follow: its strength is its share over the tellings below. */
const FAST_TIMES = 2;
const FAST_TELLINGS = 8;

interface ILight {
	/** How long it was on, and how often it came on, when the window was last told. */
	litFor: number;
	litTimes: number;
	/** The strength the window was last told. */
	strength: number;
	/** For a light that changes fast: the spans of the last tellings, each with how long it was on in it. */
	readonly recent: { readonly span: number; readonly on: number }[];
}

interface IRun {
	readonly id: number;
	readonly runner: IBaseHalfBoardRunner;
	/** The real time at which the board's time is 0, in milliseconds. It moves later by the time that is not made up. */
	origin: number;
	timer: number | undefined;
	/** How much of the board's time is run at a go, in seconds. */
	piece: number;
	/** The real time and the board's time when the run was last looked at for what changed, and the real time when the window was last told. */
	lookedAt: number;
	lookedTime: number;
	toldAt: number;
	readonly lights: Map<string, ILight>;
	/** When each button that is down went down, by the worker's clock, and the timer of each that is let go later. */
	readonly downAt: Map<string, number>;
	readonly releases: Map<string, number>;
	/** How many characters of each serial line, and how many findings, the window was told. */
	readonly sent: Map<string, number>;
	findings: number;
	/** What the window was last told is not known, as it was written for it. */
	unknown: string;
}

function messageOf(error: unknown): string {
	return String((error as Error | undefined)?.message ?? error);
}

export class BaseHalfBoardRuns {

	private readonly runs = new Map<number, IRun>();

	constructor(
		private readonly host: IBaseHalfBoardRunsHost,
		private readonly footprints: BaseHalfBoardFootprintLibrary,
		private readonly makeChip: BaseHalfBoardChipMaker
	) { }

	/** How many runs the worker holds. */
	get count(): number {
		return this.runs.size;
	}

	/** Starts a run, and says that it has begun or why it cannot. */
	start(request: IBaseHalfBoardRunRequest): void {
		const ended = (message: string) => this.host.post({ type: 'basehalf.board.run.ended', id: request.id, message });
		// A run that is started again under its number takes the place of the one before.
		this.stop(request.id);
		let runner: IBaseHalfBoardRunner;
		try {
			const reading = readBaseHalfBoard(request.text, this.footprints, request.shared);
			if (!reading.board) {
				ended(`The board file has an error: ${reading.errors[0]?.message ?? 'it is no board.'}`);
				return;
			}
			const circuit = baseHalfBoardCircuitOf(reading.board);
			const chip = circuit.parts.find(part => part.model.is === 'chip');
			if (!chip && !circuit.parts.some(part => part.model.is === 'logic')) {
				ended(BASEHALF_BOARD_NOTHING_TO_RUN);
				return;
			}
			// The currents take the ohms of the resistors from their values, as the command's run does.
			const figures = baseHalfBoardElectricalOf(reading.board);
			if (figures.errors) {
				ended(`The board file has an error: ${figures.errors[0].message}`);
				return;
			}
			// The netlists are read here from the texts the window gave, and what cannot be run is said in the command's words.
			const read = readBaseHalfBoardNetlists(reading.board, netlist => request.netlists?.[netlist] ?? {});
			if (!read.netlists) {
				ended(read.problem);
				return;
			}
			if (chip && !request.firmware) {
				ended(`No firmware is given for "${chip.name}".`);
				return;
			}
			runner = startBaseHalfBoardRun(circuit, request.firmware, this.makeChip, { serialMost: BASEHALF_BOARD_RUN_SERIAL_MOST, netlists: read.netlists });
		} catch (error) {
			// A program larger than the chip's memory is refused by the chip, in words.
			ended(messageOf(error));
			return;
		}
		const now = this.host.now();
		const findings = runner.findings;
		const run: IRun = {
			id: request.id, runner, origin: now, timer: undefined, piece: BASEHALF_BOARD_RUN_PIECE, lookedAt: now, lookedTime: 0, toldAt: now,
			lights: new Map(runner.lights.map(light => [light, { litFor: 0, litTimes: 0, strength: 0, recent: [] }])),
			downAt: new Map(), releases: new Map(),
			sent: new Map(), findings: findings.length, unknown: '[]'
		};
		this.runs.set(run.id, run);
		this.host.post({ type: 'basehalf.board.run.started', id: run.id, ...(runner.chip ? { chip: runner.chip } : {}), powered: runner.powered, findings });
		// A board whose microcontroller has no power does not run: it is held until it is stopped, and has no timer.
		if (runner.powered) {
			run.timer = this.host.setTimeout(() => this.step(run), 0);
		}
	}

	/**
	 * A button goes down, or is let go, at the board's time now. One that is
	 * let go was held for `held` milliseconds: when the worker heard of the
	 * press later than it happened, as after it built a board, the button is
	 * let go only when it was down here for that long, so that the board has
	 * the press and not a press of no time.
	 */
	press(id: number, part: string, down: boolean, held = 0): void {
		const run = this.runs.get(id);
		if (!run) {
			return;
		}
		// A release that waits is overtaken by whatever the button does next.
		const waiting = run.releases.get(part);
		if (waiting !== undefined) {
			this.host.clearTimeout(waiting);
			run.releases.delete(part);
		}
		const release = () => {
			run.releases.delete(part);
			run.downAt.delete(part);
			try {
				run.runner.release(part);
			} catch (error) {
				this.end(run, messageOf(error));
			}
		};
		if (!down) {
			const owed = held - (this.host.now() - (run.downAt.get(part) ?? -Infinity));
			if (owed > 0) {
				run.releases.set(part, this.host.setTimeout(release, owed));
			} else {
				release();
			}
			return;
		}
		if (!run.downAt.has(part)) {
			run.downAt.set(part, this.host.now());
		}
		try {
			run.runner.press(part);
		} catch (error) {
			this.end(run, messageOf(error));
		}
	}

	/** Ends a run. Nothing is said of it afterwards, and no timer of it is left. */
	stop(id: number): void {
		const run = this.runs.get(id);
		if (run) {
			this.runs.delete(id);
			if (run.timer !== undefined) {
				this.host.clearTimeout(run.timer);
				run.timer = undefined;
			}
			for (const timer of run.releases.values()) {
				this.host.clearTimeout(timer);
			}
			run.releases.clear();
		}
	}

	private end(run: IRun, message: string): void {
		if (this.runs.get(run.id) === run) {
			this.stop(run.id);
			this.host.post({ type: 'basehalf.board.run.ended', id: run.id, message });
		}
	}

	/** One slice: the board's time goes on toward the real time since the run began, for as long as the slice allows. */
	private step(run: IRun): void {
		run.timer = undefined;
		if (this.runs.get(run.id) !== run) {
			return;
		}
		const { runner } = run;
		const began = this.host.now();
		let wanted = (began - run.origin) / 1000;
		if (wanted - runner.time > BASEHALF_BOARD_RUN_BEHIND_MOST) {
			// The time beyond what a board may be behind is not made up: the board goes on from where it is.
			wanted = runner.time + BASEHALF_BOARD_RUN_BEHIND_MOST;
			run.origin = began - wanted * 1000;
		}
		try {
			for (let at = began; runner.time < wanted;) {
				const to = runner.time + run.piece;
				runner.advance(Math.min(wanted, to));
				const now = this.host.now();
				// A piece that took the machine long is followed by a shorter one, by as much; one that took less by a longer one, at most twice.
				// A piece that the end of what is owed cut short says nothing of how long a whole one takes.
				if (to <= wanted) {
					run.piece = Math.min(BASEHALF_BOARD_RUN_PIECE, Math.max(BASEHALF_BOARD_RUN_PIECE_LEAST, run.piece * Math.min(2, BASEHALF_BOARD_RUN_PIECE_MS / (now - at))));
				}
				at = now;
				if (now - began >= BASEHALF_BOARD_RUN_SLICE_MS) {
					break;
				}
			}
		} catch (error) {
			this.end(run, messageOf(error));
			return;
		}
		const caughtUp = !(runner.time < wanted);
		this.tell(run);
		run.timer = this.host.setTimeout(() => this.step(run), caughtUp ? BASEHALF_BOARD_RUN_REST_MS : 0);
	}

	/**
	 * Looks at what changed, not more often than a frame, and tells the
	 * window: what changed at once, and the time alone at its own, longer
	 * span.
	 */
	private tell(run: IRun): void {
		const { runner } = run;
		const now = this.host.now();
		const span = runner.time - run.lookedTime;
		if (now - run.lookedAt < BASEHALF_BOARD_RUN_FRAME_MS || !(span > 0)) {
			return;
		}
		run.lookedAt = now;
		run.lookedTime = runner.time;
		const lights: Record<string, number> = {};
		for (const [name, light] of run.lights) {
			const litFor = runner.litFor(name), litTimes = runner.litTimes(name);
			const on = litFor - light.litFor;
			let share = on / span;
			if (litTimes - light.litTimes >= FAST_TIMES) {
				// A light the eye does not follow: over one span its share moves with where the span happens to begin
				// and end, so it is taken over the last few, and stands still.
				light.recent.push({ span, on });
				if (light.recent.length > FAST_TELLINGS) {
					light.recent.shift();
				}
				share = light.recent.reduce((sum, one) => sum + one.on, 0) / light.recent.reduce((sum, one) => sum + one.span, 0);
			} else {
				light.recent.length = 0;
			}
			light.litFor = litFor;
			light.litTimes = litTimes;
			const strength = Math.round(Math.min(1, Math.max(0, share)) * 100) / 100;
			if (strength !== light.strength) {
				light.strength = strength;
				lights[name] = strength;
			}
		}
		const serial: IBaseHalfBoardRunSerialData[] = [];
		for (const line of runner.serial) {
			const more = line.sent - (run.sent.get(line.pin) ?? 0);
			if (more > 0) {
				run.sent.set(line.pin, line.sent);
				serial.push({ pin: line.pin, baud: line.baud, text: more < line.text.length ? line.text.slice(-more) : line.text });
			}
		}
		const found = runner.findings;
		const findings = found.slice(run.findings);
		run.findings = found.length;
		// The logic parts with outputs that have not been known for a while: told when they differ from what was told last.
		const unknown: IBaseHalfBoardRunUnknownData[] = [];
		for (const each of runner.unknown) {
			const outputs = each.outputs.filter(output => runner.time - output.since > BASEHALF_BOARD_RUN_UNKNOWN_AFTER).length;
			if (outputs > 0) {
				unknown.push({ part: each.part, outputs, why: each.why });
			}
		}
		const written = JSON.stringify(unknown);
		const changed = written !== run.unknown;
		run.unknown = written;
		if (Object.keys(lights).length === 0 && serial.length === 0 && findings.length === 0 && !changed && now - run.toldAt < BASEHALF_BOARD_RUN_TIME_MS) {
			return;
		}
		run.toldAt = now;
		this.host.post({
			type: 'basehalf.board.run.frame', id: run.id,
			time: Math.round(runner.time * 1000) / 1000,
			behind: Math.round(Math.max(0, (now - run.origin) / 1000 - runner.time) * 1000) / 1000,
			lights, serial, findings, ...(changed ? { unknown } : {})
		});
	}
}
