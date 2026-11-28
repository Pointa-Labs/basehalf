/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardChipKind, BaseHalfBoardLevel, BaseHalfBoardPinState, BaseHalfBoardRunFindingKind, IBaseHalfBoardCircuit, IBaseHalfBoardCircuitPart, IBaseHalfBoardCircuitState, baseHalfBoardLoneNode, solveBaseHalfBoardCircuit } from './basehalfBoardCircuit.js';

/**
 * A run of a board (docs/specs/board-running.md): the microcontroller's
 * firmware against the circuit, for a time of the chip's own, and what the
 * board did. Time is counted in the cycles of the chip's clock and nothing
 * reads the time of day, so the same board, firmware, and request give the
 * same report.
 */

/** What the circuit hears from the microcontroller while it runs. */
export interface IBaseHalfBoardChipEvents {
	/** A pin began to drive, stopped, or changed what it drives or how it reads. */
	pinsChanged(): void;
	/** The firmware read these pins. */
	read(pins: readonly string[]): void;
	/** The chip's serial port sent a byte. */
	serial(pin: string, baud: number, byte: number): void;
}

/** A microcontroller that runs its firmware: the emulator behind the adapter, or a script in a test. */
export interface IBaseHalfBoardChip {
	/** The cycles of its clock that it has run. */
	readonly cycles: number;
	/** The names of its pins that a circuit can be on, as the chip's own port names. */
	readonly pins: readonly string[];
	/** What a pin does now. */
	pin(name: string): BaseHalfBoardPinState;
	/** Gives a pin that reads the level of its net. */
	setInput(name: string, high: boolean): void;
	/** Runs up to a count of cycles, telling the events as they happen. */
	run(untilCycle: number): void;
}

/** Makes the chip of a board, with its firmware loaded, to tell these events. */
export type BaseHalfBoardChipMaker = (kind: BaseHalfBoardChipKind, clock: number, firmware: Uint8Array, events: IBaseHalfBoardChipEvents) => IBaseHalfBoardChip;

export interface IBaseHalfBoardPress {
	readonly part: string;
	/** When it is pressed, and for how long, in seconds. */
	readonly at: number;
	readonly for: number;
}

export interface IBaseHalfBoardRunRequest {
	/** How long the board runs, in seconds of the chip's time. */
	readonly for: number;
	readonly presses: readonly IBaseHalfBoardPress[];
}

/** The longest run, in seconds of the chip's time. */
export const BASEHALF_BOARD_RUN_LONGEST = 60;
/** The most entries a list of the report has; beyond it the report gives the count. */
export const BASEHALF_BOARD_RUN_LIST_MOST = 200;
/** A light or a net that changes more often than this in a second is given by its frequency. */
const FAST = 50;

export interface IBaseHalfBoardRunFinding {
	readonly kind: BaseHalfBoardRunFindingKind;
	readonly where: string;
	/** When it was first so, in seconds; nothing for what is so before the chip runs. */
	readonly at?: number;
	readonly message: string;
}

export interface IBaseHalfBoardRunLight {
	/** How many times it came on. */
	readonly times: number;
	/** The spans it was on, in seconds, for a light that changes slowly. */
	readonly on?: readonly (readonly [number, number])[];
	/** For a light that changes fast: how often it comes on in a second, and the share of the time it is on. */
	readonly frequency?: number;
	readonly duty?: number;
}

export interface IBaseHalfBoardRunNet {
	readonly rises: number;
	/** Where its rises are evenly spaced: how many in a second, and the share of the time it is high. */
	readonly frequency?: number;
	readonly duty?: number;
}

export interface IBaseHalfBoardRunReport {
	readonly ok: boolean;
	/** How long the chip ran, in seconds of its own time: 0 for a chip that has no power. */
	readonly ran: number;
	readonly chip: { readonly part: string; readonly is: BaseHalfBoardChipKind; readonly clock: number };
	readonly serial: readonly { readonly pin: string; readonly baud: number; readonly text: string }[];
	readonly lights: Readonly<Record<string, IBaseHalfBoardRunLight>>;
	readonly nets: Readonly<Record<string, IBaseHalfBoardRunNet>>;
	readonly findings: readonly IBaseHalfBoardRunFinding[];
	readonly notModelled: string;
}

/** A finding while a run goes, with where a view shows it. The report of a run leaves the pins out. */
export interface IBaseHalfBoardRunnerFinding extends IBaseHalfBoardRunFinding {
	/**
	 * The pins it is at, each as `PART.PIN` by the name its model knows the
	 * pin by: the pin that reads, the supply pin without its level, the pins
	 * that hold one net to different levels. None for a finding at a part.
	 */
	readonly pins: readonly string[];
}

/** A serial line of the microcontroller while a run goes. */
export interface IBaseHalfBoardRunSerial {
	/** The pin it leaves on: `U1.PD1`. */
	readonly pin: string;
	readonly baud: number;
	/** What was sent: all of it, or the newest of it for a runner that keeps only so much. */
	readonly text: string;
	/** How many characters were sent in all, by which one who asks again tells what is new. */
	readonly sent: number;
}

export interface IBaseHalfBoardRunnerOptions {
	/** The most characters kept of what a serial line sent, the newest: all of it when left out. */
	readonly serialMost?: number;
}

/**
 * A run of a board that is advanced step by step (docs/specs/board-running.md,
 * "The engine and what ships"): to a time, with a button pressed and let go
 * at any moment between, and asked at any moment what the board does now.
 * The command advances one to its end; the board view advances one in step
 * with real time. What the board does at a time of its own is the same for
 * both: a runner reads no clock but the chip's.
 */
export interface IBaseHalfBoardRunner {
	readonly chip: { readonly part: string; readonly is: BaseHalfBoardChipKind; readonly clock: number };
	/** Whether the microcontroller has its supply. One that has none does not run: advancing and pressing do nothing. */
	readonly powered: boolean;
	/** The lights of the circuit and its buttons, by their parts' names, in the order of the file. */
	readonly lights: readonly string[];
	readonly buttons: readonly string[];
	/** How long the board has run, in seconds of the chip's time: the time it was last advanced to. */
	readonly time: number;
	/** Runs the chip up to a time, in seconds of its own. A time that is not later than `time` runs nothing. */
	advance(to: number): void;
	/** Presses a button now, and lets it go. A part that is no button of the circuit is not pressed. */
	press(part: string): void;
	release(part: string): void;
	/** Whether a light is on now. */
	lit(light: string): boolean;
	/** How long a light was on from the start up to `time`, in seconds: the share of a span it was on is the difference over the span. */
	litFor(light: string): number;
	/** How many times a light came on from the start up to now. */
	litTimes(light: string): number;
	/** The level of a net now. */
	level(net: string): BaseHalfBoardLevel;
	/** What the serial lines sent so far, by the pin each leaves on. */
	readonly serial: readonly IBaseHalfBoardRunSerial[];
	/** What was found so far, in the order it was found; each kind once at each place, and at most {@link BASEHALF_BOARD_RUN_LIST_MOST}. */
	readonly findings: readonly IBaseHalfBoardRunnerFinding[];
	/** Ends the run where it is, and says what the board did. A runner that has reported runs no further. */
	report(): IBaseHalfBoardRunReport;
}

export const BASEHALF_BOARD_RUN_NOT_MODELLED = 'Voltages and currents, the timing of parts other than the microcontroller, and whether the copper joins the nets.';

/** A time in seconds as a report writes it: to a ten-thousandth. */
function seconds(value: number): number {
	return Math.round(value * 1e4) / 1e4;
}

/** How often something happens in a second, with four figures. */
function hertz(value: number): number {
	return Number(value.toPrecision(4));
}

/** What a thing that is on and off did: the times it came on, and for a regular one how often and how much of the time. */
class Trace {
	private readonly spans: [number, number][] = [];
	private count = 0;
	private since: number | undefined;
	private total = 0;
	private first: number | undefined;
	private last: number | undefined;
	/** The longest and the shortest time from one coming on to the next. */
	private longest = 0;
	private shortest = Infinity;
	private started = false;

	/** @param countsFirst Whether being on from the start counts as coming on: it does for a light, and not for a net, which rises only from low. */
	constructor(private readonly countsFirst: boolean) { }

	set(on: boolean, at: number): void {
		const first = !this.started;
		this.started = true;
		if (on === (this.since !== undefined)) {
			return;
		}
		if (on && first && !this.countsFirst) {
			this.since = at;
			return;
		}
		if (on) {
			this.since = at;
			this.count++;
			if (this.last !== undefined) {
				this.longest = Math.max(this.longest, at - this.last);
				this.shortest = Math.min(this.shortest, at - this.last);
			}
			this.first ??= at;
			this.last = at;
		} else {
			this.total += at - this.since!;
			if (this.spans.length < BASEHALF_BOARD_RUN_LIST_MOST) {
				this.spans.push([seconds(this.since!), seconds(at)]);
			}
			this.since = undefined;
		}
	}

	get times(): number {
		return this.count;
	}

	/** Whether it is on now. */
	get on(): boolean {
		return this.since !== undefined;
	}

	/** How long it was on up to a time, in seconds. */
	onFor(at: number): number {
		return this.total + (this.since !== undefined ? Math.max(0, at - this.since) : 0);
	}

	/** Ends the trace at the end of the run. */
	end(at: number): { readonly spans: readonly (readonly [number, number])[]; readonly frequency: number | undefined; readonly duty: number | undefined; readonly regular: boolean } {
		this.set(false, at);
		const span = this.last !== undefined && this.first !== undefined ? this.last - this.first : 0;
		const frequency = this.count >= 3 && span > 0 ? (this.count - 1) / span : undefined;
		// Regular: no gap between two comings-on differs from another by more than a hundredth.
		const regular = frequency !== undefined && this.longest - this.shortest <= this.longest * 0.01;
		return { spans: this.spans, frequency, duty: at > 0 ? this.total / at : undefined, regular };
	}
}

/**
 * Starts a run of a board. The circuit has one microcontroller; `firmware` is
 * its program. A circuit whose chip has no power is not run: its runner says
 * so, and reports that.
 */
export function startBaseHalfBoardRun(circuit: IBaseHalfBoardCircuit, firmware: Uint8Array, makeChip: BaseHalfBoardChipMaker, options: IBaseHalfBoardRunnerOptions = {}): IBaseHalfBoardRunner {
	const chipPart = circuit.parts.find(part => part.model.is === 'chip') as IBaseHalfBoardCircuitPart & { readonly model: { readonly is: 'chip'; readonly chip: BaseHalfBoardChipKind; readonly clock: number } };
	const clock = chipPart.model.clock;
	const serialMost = options.serialMost ?? Infinity;
	const findings: { readonly finding: IBaseHalfBoardRunFinding; readonly pins: readonly string[] }[] = [];
	const found = (finding: IBaseHalfBoardRunFinding, pins: readonly string[]) => {
		if (!findings.some(other => other.finding.kind === finding.kind && other.finding.where === finding.where) && findings.length < BASEHALF_BOARD_RUN_LIST_MOST) {
			findings.push({ finding, pins });
		}
	};
	const nodeOfChipPin = (pin: string) => chipPart.nodes.get(pin) ?? baseHalfBoardLoneNode(chipPart.name, pin);
	// The nets that another part of the circuit is on. A net with the chip alone on it leads off the board, through a
	// connector or a test point, and what comes in there is not the circuit's to hold.
	const held = new Set(circuit.parts.filter(part => part !== chipPart).flatMap(part => [...part.nodes.values()]));
	const buttons = circuit.parts.filter(part => part.model.is === 'button').map(part => part.name);

	// Before the chip runs: its supply. A chip that has none drives nothing and runs nothing.
	let state: IBaseHalfBoardCircuitState = solveBaseHalfBoardCircuit(circuit, new Map(), new Set());
	const powered = state.level(nodeOfChipPin('VCC')) === 'high' && state.level(nodeOfChipPin('GND')) === 'low';
	if (!powered) {
		for (const [pin, wanted] of [['VCC', 'high'], ['GND', 'low']] as const) {
			if (state.level(nodeOfChipPin(pin)) !== wanted) {
				const where = `${chipPart.name}.${pin}`;
				found({ kind: 'no power', where, message: `${where} does not reach a ${wanted} level, so the microcontroller has no power and does not run.` }, [where]);
			}
		}
	}

	const lights = new Map<string, Trace>(circuit.parts.filter(part => part.model.is === 'led').map(part => [part.name, new Trace(true)]));
	const serial = new Map<string, { baud: number; text: string; sent: number }>();
	const pressed = new Set<string>();
	// The nets a pin of the chip is on, each with what it did.
	const nets = new Map<string, Trace>();
	// The pins that read a net nothing holds: a finding once the firmware reads one of them.
	let floating = new Set<string>();
	let chip: IBaseHalfBoardChip | undefined;
	/** The time the board was last advanced to, and whether the run has ended in its report. */
	let time = 0;
	let reported: IBaseHalfBoardRunReport | undefined;
	const now = () => (chip?.cycles ?? 0) / clock;

	const solve = () => {
		const states = new Map<string, BaseHalfBoardPinState>();
		for (const pin of chip?.pins ?? []) {
			states.set(pin, chip!.pin(pin));
		}
		state = solveBaseHalfBoardCircuit(circuit, states, pressed);
		const at = now();
		for (const { pins, ...finding } of state.findings) {
			found({ ...finding, at: seconds(at) }, pins ?? []);
		}
		floating = new Set();
		for (const [pin, does] of states) {
			const node = nodeOfChipPin(pin);
			const level: BaseHalfBoardLevel = state.level(node);
			if (does === 'input' || does === 'pullup') {
				// A pin that is in no net, or on a net that leads off the board, reads what comes: nothing is wrong with it.
				if (level === 'none' && held.has(node)) {
					floating.add(pin);
				}
				// A net that two drivers fight over is found as their conflict, and not again here.
				if (level === 'unknown' && !state.conflicted(node)) {
					const where = `${chipPart.name}.${pin}`;
					found({ kind: 'unknown', where, at: seconds(at), message: `${where} reads the net "${node}", which is held high and low at once, both weakly: its level is not known without the voltages.` }, [where]);
				}
				chip!.setInput(pin, level === 'high');
			} else if (chipPart.nodes.has(pin)) {
				let trace = nets.get(node);
				if (!trace) {
					trace = new Trace(false);
					nets.set(node, trace);
				}
				trace.set(level === 'high', at);
			}
		}
		for (const [name, trace] of lights) {
			trace.set(state.lit.has(name), at);
		}
	};

	if (powered) {
		chip = makeChip(chipPart.model.chip, clock, firmware, {
			pinsChanged: solve,
			read: pins => {
				for (const pin of pins) {
					// A pin that the chip itself has taken since, as its serial port takes its sending pin, reads nothing of the net.
					if (floating.has(pin) && chip!.pin(pin) === 'input') {
						const where = `${chipPart.name}.${pin}`;
						found({ kind: 'floating', where, at: seconds(now()), message: `The firmware reads ${where}, and nothing holds its net "${nodeOfChipPin(pin)}" to a level: no driver, no resistor to one, and no pull-up.` }, [where]);
					}
				}
			},
			serial: (pin, baud, byte) => {
				const where = `${chipPart.name}.${pin}`;
				const line = serial.get(where) ?? { baud, text: '', sent: 0 };
				line.baud = baud;
				line.text += String.fromCharCode(byte);
				line.sent++;
				// Cut when it is twice as long as what is kept, so that a long run does not cut at every character.
				if (line.text.length > 2 * serialMost) {
					line.text = line.text.slice(-serialMost);
				}
				serial.set(where, line);
			}
		});
		solve();
	}

	const report = (): IBaseHalfBoardRunReport => {
		const ran = time;
		const lightReport: Record<string, IBaseHalfBoardRunLight> = {};
		for (const [name, trace] of lights) {
			const times = trace.times;
			const ended = trace.end(ran);
			lightReport[name] = ended.frequency !== undefined && ended.frequency > FAST
				? { times, frequency: hertz(ended.frequency), duty: Number((ended.duty ?? 0).toFixed(3)) }
				: { times, on: ended.spans };
		}
		const netReport: Record<string, IBaseHalfBoardRunNet> = {};
		for (const name of circuit.nets) {
			const trace = nets.get(name);
			if (!trace || trace.times === 0) {
				continue;
			}
			const rises = trace.times;
			const ended = trace.end(ran);
			netReport[name] = ended.regular && ended.frequency !== undefined ? { rises, frequency: hertz(ended.frequency), duty: Number((ended.duty ?? 0).toFixed(3)) } : { rises };
		}
		return {
			ok: powered && findings.length === 0,
			ran,
			chip: { part: chipPart.name, is: chipPart.model.chip, clock },
			serial: [...serial].map(([pin, line]) => ({ pin, baud: line.baud, text: line.text.length > serialMost ? line.text.slice(-serialMost) : line.text })),
			lights: lightReport,
			nets: netReport,
			findings: findings.map(found => found.finding),
			notModelled: BASEHALF_BOARD_RUN_NOT_MODELLED
		};
	};

	const change = (part: string, down: boolean) => {
		if (!chip || reported || !buttons.includes(part) || pressed.has(part) === down) {
			return;
		}
		if (down) {
			pressed.add(part);
		} else {
			pressed.delete(part);
		}
		solve();
	};

	return {
		chip: { part: chipPart.name, is: chipPart.model.chip, clock },
		powered,
		lights: [...lights.keys()],
		buttons,
		get time() {
			return time;
		},
		advance(to: number): void {
			if (!chip || reported || !(to > time)) {
				return;
			}
			chip.run(Math.round(to * clock));
			time = to;
		},
		press: part => change(part, true),
		release: part => change(part, false),
		lit: light => lights.get(light)?.on ?? false,
		litFor: light => lights.get(light)?.onFor(time) ?? 0,
		litTimes: light => lights.get(light)?.times ?? 0,
		level: net => state.level(net),
		get serial() {
			return [...serial].map(([pin, line]) => ({ pin, baud: line.baud, text: line.text.length > serialMost ? line.text.slice(-serialMost) : line.text, sent: line.sent }));
		},
		get findings() {
			return findings.map(found => ({ ...found.finding, pins: found.pins }));
		},
		report: () => reported ??= report()
	};
}

/**
 * Runs a board for a time of the chip's own, with the presses of the
 * request, and reports what it did. A circuit whose chip has no power is
 * reported without a run.
 */
export function runBaseHalfBoard(circuit: IBaseHalfBoardCircuit, firmware: Uint8Array, makeChip: BaseHalfBoardChipMaker, request: IBaseHalfBoardRunRequest): IBaseHalfBoardRunReport {
	const runner = startBaseHalfBoardRun(circuit, firmware, makeChip);
	// The moments a button changes, in order; the chip runs from one to the next.
	const moments = request.presses.flatMap(press => [{ at: press.at, part: press.part, down: true }, { at: press.at + press.for, part: press.part, down: false }])
		.filter(moment => moment.at < request.for)
		.sort((a, b) => a.at - b.at || Number(a.down) - Number(b.down));
	for (const moment of moments) {
		runner.advance(moment.at);
		if (moment.down) {
			runner.press(moment.part);
		} else {
			runner.release(moment.part);
		}
	}
	runner.advance(request.for);
	return runner.report();
}
