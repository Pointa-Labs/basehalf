/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { baseHalfBoardCircuitOf } from '../../../../platform/basehalfBoards/common/basehalfBoardCircuitOf.js';
import { type IBaseHalfBoardBuiltCopper, baseHalfBoardCopperAt } from '../../../../platform/basehalfBoards/common/basehalfBoardCopperAt.js';
import type { BaseHalfBoardFootprintLibrary } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { readBaseHalfBoardEeprom } from '../../../../platform/basehalfBoards/common/basehalfBoardFirmware.js';
import { baseHalfBoardElectricalOf } from '../../../../platform/basehalfBoards/common/basehalfBoardRatings.js';
import { readBaseHalfBoard } from '../../../../platform/basehalfBoards/common/basehalfBoardReader.js';
import { type BaseHalfBoardChipMaker, type IBaseHalfBoardRunner, startBaseHalfBoardRun } from '../../../../platform/basehalfBoards/common/basehalfBoardRun.js';
import { BASEHALF_BOARD_NOTHING_TO_RUN, readBaseHalfBoardNetlists } from '../../../../platform/basehalfBoards/common/basehalfBoardRunFiles.js';
import type { IBaseHalfWorldSharedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldShared.js';
import { BaseHalfBoardDisplayTeller } from './basehalfBoardDisplays.js';
import type { IBaseHalfBoardRunDisplayData } from '../../../../platform/basehalfBoards/common/basehalfBoardDisplay.js';
import type { BaseHalfBoardRunReply, IBaseHalfBoardRunNetData, IBaseHalfBoardRunPartData, IBaseHalfBoardRunRequest, IBaseHalfBoardRunSerialData, IBaseHalfBoardRunUnknownData } from './basehalfBoardWorkerProtocol.js';

/**
 * What the window's worker does with a run of a board
 * (docs/specs/board-running.md, "A run in the board view"): it advances the
 * runner in step with real time, in slices between which the worker hears
 * the window, and tells the window what changed. A board runs with its
 * microcontroller's firmware, with the netlists of its own logic, or with
 * both. The worker's bundle takes
 * this module in; a test plays its clock and its timers.
 */

/** What a run reads of the world outside it: the clock and the timers. */
export interface IBaseHalfRunClock {
	/** The real time now, in milliseconds from any start. */
	now(): number;
	setTimeout(handler: () => void, milliseconds: number): number;
	clearTimeout(timer: number): void;
}

/** The clock, the timers, and the way to the window. */
export interface IBaseHalfBoardRunsHost extends IBaseHalfRunClock {
	post(reply: BaseHalfBoardRunReply): void;
	/** The copper of the board of a text that the worker built and keeps, by which a run holds a net with a pour to its current (D191). */
	built?(text: string, shared: IBaseHalfWorldSharedFiles | undefined): IBaseHalfBoardBuiltCopper | undefined;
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

/**
 * The strength of a light that a view draws (docs/specs/board-running.md, "A
 * light"), worked out at each look of the worker from how long it was on and
 * how often it came on: its share of the span since the look before, and for
 * a light that came on twice or more in that span, its share over the last
 * looks, so that a light the eye does not follow stands still.
 */
export class BaseHalfRunLight {

	/** How long it was on, and how often it came on, when it was last looked at. */
	private litFor = 0;
	private litTimes = 0;
	/** The strength the window was last told. */
	strength = 0;
	/** For a light that changes fast: the spans of the last looks, each with how long it was on in it. */
	private readonly recent: { readonly span: number; readonly on: number }[] = [];

	/** Looks at the light over a span of the run's time: answers its strength, to a hundredth, where it changed, and nothing while it stays. */
	look(litFor: number, litTimes: number, span: number): number | undefined {
		const on = litFor - this.litFor;
		let share = on / span;
		if (litTimes - this.litTimes >= FAST_TIMES) {
			// A light the eye does not follow: over one span its share moves with where the span happens to begin
			// and end, so it is taken over the last few, and stands still.
			this.recent.push({ span, on });
			if (this.recent.length > FAST_TELLINGS) {
				this.recent.shift();
			}
			share = this.recent.reduce((sum, one) => sum + one.on, 0) / this.recent.reduce((sum, one) => sum + one.span, 0);
		} else {
			this.recent.length = 0;
		}
		this.litFor = litFor;
		this.litTimes = litTimes;
		const strength = Math.round(Math.min(1, Math.max(0, share)) * 100) / 100;
		if (strength === this.strength) {
			return undefined;
		}
		this.strength = strength;
		return strength;
	}
}

/**
 * A net as the schematic draws it, worked out at each look of the worker
 * (docs/specs/schematic.md, "A run in the schematic"): a net that rose twice
 * or more in the span since the look before switches faster than the eye
 * follows, and has its share of the time high over the last looks, as a
 * light that the eye does not follow has its strength.
 */
export class BaseHalfRunNet {

	/** How long it was high, and how often it rose, when it was last looked at. */
	private time = 0;
	private rises = 0;
	private readonly recent: { readonly span: number; readonly high: number }[] = [];

	/** Looks at the net over a span of the run's time: answers its share of the time high, to a hundredth, while it switches fast, and nothing while it does not. */
	look(followed: { readonly time: number; readonly rises: number } | undefined, span: number): number | undefined {
		if (!followed) {
			return undefined;
		}
		const high = followed.time - this.time;
		const fast = followed.rises - this.rises >= FAST_TIMES;
		this.time = followed.time;
		this.rises = followed.rises;
		if (!fast) {
			this.recent.length = 0;
			return undefined;
		}
		this.recent.push({ span, high });
		if (this.recent.length > FAST_TELLINGS) {
			this.recent.shift();
		}
		const share = this.recent.reduce((sum, one) => sum + one.high, 0) / this.recent.reduce((sum, one) => sum + one.span, 0);
		return Math.round(Math.min(1, Math.max(0, share)) * 100) / 100;
	}
}

/**
 * The buttons that are down in a run (docs/specs/board-running.md, "A
 * button"): when each went down, by the worker's clock, and the release of
 * each that waits. A button is down for as long as it was held in the window,
 * also when the worker hears of the press late and of the release with it,
 * as after it built a board.
 */
export class BaseHalfRunButtons {

	private readonly downAt = new Map<string, number>();
	private readonly releases = new Map<string, number>();

	constructor(private readonly clock: IBaseHalfRunClock) { }

	/**
	 * A button goes down, or is let go after it was held for `held`
	 * milliseconds; `act` presses it or lets it go in the runner. A release
	 * that waits is overtaken by whatever the button does next.
	 */
	press(part: string, down: boolean, held: number, act: (down: boolean) => void): void {
		const waiting = this.releases.get(part);
		if (waiting !== undefined) {
			this.clock.clearTimeout(waiting);
			this.releases.delete(part);
		}
		const release = () => {
			this.releases.delete(part);
			this.downAt.delete(part);
			act(false);
		};
		if (!down) {
			const owed = held - (this.clock.now() - (this.downAt.get(part) ?? -Infinity));
			if (owed > 0) {
				this.releases.set(part, this.clock.setTimeout(release, owed));
			} else {
				release();
			}
			return;
		}
		if (!this.downAt.has(part)) {
			this.downAt.set(part, this.clock.now());
		}
		act(true);
	}

	/** No release waits any more, and no timer of one is left. */
	clear(): void {
		for (const timer of this.releases.values()) {
			this.clock.clearTimeout(timer);
		}
		this.releases.clear();
	}
}

/** What a slice runs on: a runner, the real time at which its time is 0, in milliseconds, which moves later by the time that is not made up, and how much of its time is run at a go, in seconds. */
export interface IBaseHalfRunSlicing {
	readonly runner: { readonly time: number; advance(to: number): void };
	origin: number;
	piece: number;
}

/**
 * One slice of a run (docs/specs/board-running.md, "Where it runs"): its time
 * goes on toward the real time since it began, a piece at a time, for as
 * long as a slice allows. Time beyond what a run may be behind is not made
 * up. Answers whether the run has caught up; what the runner throws is
 * thrown.
 */
export function sliceBaseHalfRun(run: IBaseHalfRunSlicing, now: () => number): boolean {
	const { runner } = run;
	const began = now();
	let wanted = (began - run.origin) / 1000;
	if (wanted - runner.time > BASEHALF_BOARD_RUN_BEHIND_MOST) {
		// The time beyond what a run may be behind is not made up: the run goes on from where it is.
		wanted = runner.time + BASEHALF_BOARD_RUN_BEHIND_MOST;
		run.origin = began - wanted * 1000;
	}
	for (let at = began; runner.time < wanted;) {
		const to = runner.time + run.piece;
		runner.advance(Math.min(wanted, to));
		const time = now();
		// A piece that took the machine long is followed by a shorter one, by as much; one that took less by a longer one, at most twice.
		// A piece that the end of what is owed cut short says nothing of how long a whole one takes.
		if (to <= wanted) {
			run.piece = Math.min(BASEHALF_BOARD_RUN_PIECE, Math.max(BASEHALF_BOARD_RUN_PIECE_LEAST, run.piece * Math.min(2, BASEHALF_BOARD_RUN_PIECE_MS / (time - at))));
		}
		at = time;
		if (time - began >= BASEHALF_BOARD_RUN_SLICE_MS) {
			break;
		}
	}
	return !(runner.time < wanted);
}

interface IRun extends IBaseHalfRunSlicing {
	readonly id: number;
	readonly runner: IBaseHalfBoardRunner;
	timer: number | undefined;
	/** The real time and the board's time when the run was last looked at for what changed, and the real time when the window was last told. */
	lookedAt: number;
	lookedTime: number;
	toldAt: number;
	readonly lights: Map<string, BaseHalfRunLight>;
	readonly buttons: BaseHalfRunButtons;
	/** How many characters of each serial line, and how many findings, the window was told. */
	readonly sent: Map<string, number>;
	findings: number;
	/** What the window was last told is not known, as it was written for it. */
	unknown: string;
	/** The nets and the parts of the circuit, and what the window was last told of each, as it was written (D194). */
	readonly nets: ReadonlyMap<string, BaseHalfRunNet>;
	readonly parts: readonly string[];
	readonly told: Map<string, string>;
	/** Where each stepper was when it was last looked at, in turns, by which its speed is told. */
	readonly turns: Map<string, number>;
	/** What each part had carried when the run was last looked at, and the time of it, by which a part's mean current over a frame is told. */
	carried: { readonly time: number; readonly charge: ReadonlyMap<string, number> };
	/** What the window was told of each display, by its part (D207). */
	readonly displays: Map<string, BaseHalfBoardDisplayTeller>;
}

/** A figure as the schematic is told it: to three figures, and 0 below a thousandth of its unit's thousandth. */
function figure(value: number): number {
	return Math.abs(value) < 1e-6 ? 0 : Number(value.toPrecision(3));
}

/** The words of what a runner or a reader threw. */
export function baseHalfRunMessageOf(error: unknown): string {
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
		let circuitNets: readonly string[] = [], circuitParts: readonly string[] = [];
		try {
			const reading = readBaseHalfBoard(request.text, this.footprints, request.shared);
			if (!reading.board) {
				ended(`The board file has an error: ${reading.errors[0]?.message ?? 'it is no board.'}`);
				return;
			}
			const circuit = baseHalfBoardCircuitOf(reading.board);
			circuitNets = circuit.nets;
			circuitParts = circuit.parts.map(part => part.name);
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
			// What its EEPROM holds is read here from the file the window gave, by the chip's kind, in the command's words (D212).
			let eeprom: Uint8Array | undefined;
			if (request.eeprom && chip?.model.is === 'chip') {
				const bytes = readBaseHalfBoardEeprom(request.eeprom.content, chip.model.chip);
				if (!bytes.bytes) {
					ended(`The EEPROM's file ${request.eeprom.name} ${bytes.problem}.`);
					return;
				}
				eeprom = bytes.bytes;
			}
			// The copper of each net is held to its current: a net with a pour by the board the view shows, which the worker keeps (D191).
			const copper = baseHalfBoardCopperAt(reading.board, () => this.host.built?.(request.text, request.shared));
			runner = startBaseHalfBoardRun(circuit, request.firmware, this.makeChip, { serialMost: BASEHALF_BOARD_RUN_SERIAL_MOST, netlists: read.netlists, copper, ...eeprom ? { eeprom } : {} });
		} catch (error) {
			// A program larger than the chip's memory is refused by the chip, in words.
			ended(baseHalfRunMessageOf(error));
			return;
		}
		const now = this.host.now();
		const findings = runner.findings;
		const run: IRun = {
			id: request.id, runner, origin: now, timer: undefined, piece: BASEHALF_BOARD_RUN_PIECE, lookedAt: now, lookedTime: 0, toldAt: now,
			lights: new Map(runner.lights.map(light => [light, new BaseHalfRunLight()])),
			buttons: new BaseHalfRunButtons(this.host),
			sent: new Map(), findings: findings.length, unknown: '[]',
			nets: new Map(circuitNets.map(net => [net, new BaseHalfRunNet()])), parts: circuitParts, told: new Map(), turns: new Map(), carried: { time: 0, charge: new Map() },
			displays: new Map(runner.displays.map(display => [display, new BaseHalfBoardDisplayTeller()]))
		};
		this.runs.set(run.id, run);
		// What each part carries is added up from the start, for the mean current of each frame.
		runner.carried();
		this.host.post({ type: 'basehalf.board.run.started', id: run.id, ...(runner.chip ? { chip: runner.chip } : {}), powered: runner.runs, findings });
		// A board whose microcontroller nothing could give power does not run: it is held until it is stopped, and has no timer.
		// One whose microcontroller has no power at the start but could, as behind a key, runs, and its chip starts when its power comes (D187).
		if (runner.runs) {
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
		run.buttons.press(part, down, held, pressed => {
			try {
				if (pressed) {
					run.runner.press(part);
				} else {
					run.runner.release(part);
				}
			} catch (error) {
				this.end(run, baseHalfRunMessageOf(error));
			}
		});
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
			run.buttons.clear();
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
		let caughtUp: boolean;
		try {
			caughtUp = sliceBaseHalfRun(run, () => this.host.now());
		} catch (error) {
			this.end(run, baseHalfRunMessageOf(error));
			return;
		}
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
			const strength = light.look(runner.litFor(name), runner.litTimes(name), span);
			if (strength !== undefined) {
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
		const { nets, parts } = this.states(run, span);
		// The pages of each display's panel that changed since the window was told them (D207).
		let displays: Record<string, IBaseHalfBoardRunDisplayData> | undefined;
		for (const [part, teller] of run.displays) {
			const shown = runner.display(part);
			const told = shown ? teller.tell(shown) : undefined;
			if (told) {
				(displays ??= {})[part] = told;
			}
		}
		const live = { ...(nets ? { nets } : {}), ...(parts ? { parts } : {}), ...(displays ? { displays } : {}) };
		if (Object.keys(lights).length === 0 && serial.length === 0 && findings.length === 0 && !changed && !nets && !parts && !displays && now - run.toldAt < BASEHALF_BOARD_RUN_TIME_MS) {
			return;
		}
		run.toldAt = now;
		this.host.post({
			type: 'basehalf.board.run.frame', id: run.id,
			time: Math.round(runner.time * 1000) / 1000,
			behind: Math.round(Math.max(0, (now - run.origin) / 1000 - runner.time) * 1000) / 1000,
			lights, serial, findings, ...(changed ? { unknown } : {}), ...live
		});
	}

	/**
	 * What the schematic draws of the run (docs/specs/schematic.md, "A run in
	 * the schematic"): each net whose level or voltage changed since the
	 * window was last told, or whose share of the time high did while it
	 * switches fast, and each part whose mean current over the span, speed,
	 * or angle did, to three figures; nothing of what stayed.
	 */
	private states(run: IRun, span: number): { readonly nets?: Record<string, IBaseHalfBoardRunNetData>; readonly parts?: Record<string, IBaseHalfBoardRunPartData> } {
		const { runner, told } = run;
		let nets: Record<string, IBaseHalfBoardRunNetData> | undefined;
		for (const [net, follower] of run.nets) {
			const high = follower.look(runner.highFor(net), span);
			let state: IBaseHalfBoardRunNetData;
			if (high !== undefined) {
				state = { high };
			} else {
				const measured = runner.volts(net);
				state = { level: runner.level(net), ...(measured !== undefined ? { volts: figure(measured) } : {}) };
			}
			const written = `${state.level ?? ''}|${state.volts ?? ''}|${state.high ?? ''}`;
			if (told.get(`net|${net}`) !== written) {
				told.set(`net|${net}`, written);
				(nets ??= {})[net] = state;
			}
		}
		let parts: Record<string, IBaseHalfBoardRunPartData> | undefined;
		// A part's current is its mean over the span since the run was last looked at, as a meter in its way reads it: a part
		// that a wave switches carries its mean, not what the moment of the look happened to find, and one whose current turns
		// its net, the size of what it carried with its sign (D248).
		const carried = runner.carried();
		const before = run.carried;
		const worked = carried ? carried.time - before.time : 0;
		if (carried) {
			run.carried = { time: carried.time, charge: new Map(carried.charge) };
		}
		for (const part of run.parts) {
			const charge = worked > 0 ? carried!.charge.get(part) : undefined;
			const state: { amps?: number; rpm?: number; angle?: number } = charge !== undefined ? { amps: figure(Math.abs(charge - (before.charge.get(part) ?? 0)) / worked) } : {};
			const now = runner.actuators.includes(part) ? runner.actuator(part) : undefined;
			if (now?.is === 'motor' && now.speed !== undefined) {
				state.rpm = figure(now.speed * 60);
			} else if (now?.is === 'stepper') {
				// A stepper's speed is the turns it made since it was last looked at.
				const before = run.turns.get(part) ?? now.turns;
				run.turns.set(part, now.turns);
				state.rpm = figure((now.turns - before) / span * 60);
			} else if (now?.is === 'servo' && now.angle !== undefined) {
				state.angle = Math.round(now.angle);
			}
			if (Object.keys(state).length === 0) {
				continue;
			}
			const written = `${state.amps ?? ''}|${state.rpm ?? ''}|${state.angle ?? ''}`;
			if (told.get(`part|${part}`) !== written) {
				told.set(`part|${part}`, written);
				(parts ??= {})[part] = state;
			}
		}
		return { nets, parts };
	}
}
