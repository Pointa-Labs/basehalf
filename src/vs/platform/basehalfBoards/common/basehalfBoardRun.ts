/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardChipKind, BaseHalfBoardLevel, BaseHalfBoardPinState, BaseHalfBoardRunFindingKind, IBaseHalfBoardCircuit, IBaseHalfBoardCircuitPart, IBaseHalfBoardCircuitState, baseHalfBoardLoneNode, solveBaseHalfBoardCircuit } from './basehalfBoardCircuit.js';
import { BASEHALF_BOARD_LOGIC_UNKNOWN, BaseHalfBoardLogic, IBaseHalfBoardNetlist } from './basehalfBoardLogic.js';

/**
 * A run of a board (docs/specs/board-running.md): the microcontroller's
 * firmware and the product's own logic against the circuit, for a time of
 * the board's own, and what the board did. Time is counted in the cycles of
 * the chip's clock and in the edges of the board's clocks, and nothing reads
 * the time of day, so the same board, firmware, netlists, and request give
 * the same report.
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
/** The most edges of the board's clocks a run of the command takes ("Logic of one's own"). */
export const BASEHALF_BOARD_RUN_EDGES_MOST = 20_000_000;
/** After how many rounds of the logic and the circuit changing each other a moment is said not to settle. */
const ROUNDS = 100;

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

/** What a logic part is and did: its gates and registers, and the edges of clocks its registers took. */
export interface IBaseHalfBoardRunLogic {
	readonly gates: number;
	readonly registers: number;
	readonly edges: number;
}

export interface IBaseHalfBoardRunReport {
	readonly ok: boolean;
	/** How long the board ran, in seconds of its own time: 0 for a board whose microcontroller has no power. */
	readonly ran: number;
	/** The microcontroller, for a board that has one. */
	readonly chip?: { readonly part: string; readonly is: BaseHalfBoardChipKind; readonly clock: number };
	/** The logic parts by their names, for a board that has some. */
	readonly logic?: Readonly<Record<string, IBaseHalfBoardRunLogic>>;
	/** What was watched, by its name as the request gave it. */
	readonly watched?: Readonly<Record<string, IBaseHalfBoardRunWatched>>;
	/** Each press of the request, and whether a net changed its level at the moment of it: a press that changes nothing joins nothing new. */
	readonly presses?: readonly { readonly part: string; readonly at: number; readonly changed: boolean }[];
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

/** A logic part with outputs that are not known at a moment of a run. */
export interface IBaseHalfBoardRunUnknown {
	/** The logic part, by its name. */
	readonly part: string;
	/** Its outputs that are not known, by their pins, in the order of the module's ports: each with the time since which it has not been known, in seconds. */
	readonly outputs: readonly { readonly pin: string; readonly since: number }[];
	/**
	 * Why, as far as the logic knows, in a sentence: its inputs that are not
	 * known, each with its net, or else the registers that hold no known
	 * value, by the names the description gives them and the lines they are
	 * written on. The finding of a report ends with this sentence.
	 */
	readonly why: string;
}

export interface IBaseHalfBoardRunnerOptions {
	/** The most characters kept of what a serial line sent, the newest: all of it when left out. */
	readonly serialMost?: number;
	/** The netlist of each logic part, by the part's name, as it was read. */
	readonly netlists?: ReadonlyMap<string, IBaseHalfBoardNetlist>;
	/** What is watched: nets by their names, and signals of logic as `PART.signal`. Each change of one is kept with its time. */
	readonly watch?: readonly string[];
}

/** What a watched net or signal did: how many times it changed, and the first of its changes, each with its time in seconds. */
export interface IBaseHalfBoardRunWatched {
	readonly changes: number;
	/** A net is `high`, `low`, `none`, or `unknown`; a signal of logic is its number, or nothing while a bit of it is not known. */
	readonly at: readonly (readonly [number, string | number | null])[];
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
	/** The microcontroller, or nothing for a board that runs logic alone. */
	readonly chip: { readonly part: string; readonly is: BaseHalfBoardChipKind; readonly clock: number } | undefined;
	/** Whether the microcontroller has its supply. One that has none does not run: advancing and pressing do nothing. A board without one runs. */
	readonly powered: boolean;
	/** The lights of the circuit and its buttons, by their parts' names, in the order of the file. */
	readonly lights: readonly string[];
	readonly buttons: readonly string[];
	/** How long the board has run, in seconds of the chip's time: the time it was last advanced to. */
	readonly time: number;
	/** Runs the chip up to a time, in seconds of its own. A time that is not later than `time` runs nothing. */
	advance(to: number): void;
	/** Presses a button now, and lets it go. A part that is no button of the circuit is not pressed. Answers whether a net changed its level at that moment. */
	press(part: string): boolean;
	release(part: string): boolean;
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
	/**
	 * The logic parts that have outputs that are not known now, in the order
	 * of the file: before its first reset every design is so, and that is no
	 * finding. It is worked out when it is asked for, and costs nothing
	 * otherwise. The report says the same of each such output when the run
	 * ends there.
	 */
	readonly unknown: readonly IBaseHalfBoardRunUnknown[];
	/** Ends the run where it is, and says what the board did. A runner that has reported runs no further. */
	report(): IBaseHalfBoardRunReport;
}

export const BASEHALF_BOARD_RUN_NOT_MODELLED = 'Voltages and currents, the timing of parts other than the microcontroller, and whether the copper joins the nets.';

/** A time in seconds as a report writes it: to a millionth. */
function seconds(value: number): number {
	return Math.round(value * 1e6) / 1e6;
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

/** A clock of the board while it runs. */
interface IRunningClock {
	readonly part: IBaseHalfBoardCircuitPart;
	/** Half of its period, in seconds. */
	readonly half: number;
	/** How many edges it has made, and whether it is high. */
	edges: number;
	high: boolean;
	/** Whether only inputs of logic are on its net: its edge is then given to them without the circuit being worked out. */
	readonly quiet: boolean;
}

/** A logic part of the board while it runs. */
interface IRunningLogic {
	readonly part: IBaseHalfBoardCircuitPart;
	readonly logic: BaseHalfBoardLogic;
	/** Its inputs and outputs that the part names as pins, each with the node of its pin. */
	readonly inputs: readonly { readonly pin: string; readonly node: string }[];
	readonly outputs: readonly { readonly pin: string; readonly node: string }[];
	/** What its outputs do, as the circuit takes it. */
	readonly does: Map<string, BaseHalfBoardPinState>;
	/** Whether it stopped because it did not settle. */
	stopped: boolean;
	/** Since when each output that is not known has not been, in seconds. */
	readonly unknownSince: Map<string, number>;
}

/** A part that holds a reset line low for a time from the start, and high after, while it runs. */
interface IRunningReset {
	readonly part: IBaseHalfBoardCircuitPart;
	readonly until: number;
	released: boolean;
}

/** How many edges the clocks of a circuit make in a time, in seconds. */
export function baseHalfBoardClockEdges(circuit: IBaseHalfBoardCircuit, time: number): number {
	let edges = 0;
	for (const part of circuit.parts) {
		if (part.model.is === 'clock') {
			edges += Math.floor(time * part.model.hertz * 2);
		}
	}
	return edges;
}

/**
 * Starts a run of a board. The circuit has one microcontroller at most, of
 * which `firmware` is the program, and any number of clocks and of logic
 * parts, each of which has its netlist in the options. A circuit whose chip
 * has no power is not run: its runner says so, and reports that.
 */
export function startBaseHalfBoardRun(circuit: IBaseHalfBoardCircuit, firmware: Uint8Array | undefined, makeChip: BaseHalfBoardChipMaker, options: IBaseHalfBoardRunnerOptions = {}): IBaseHalfBoardRunner {
	const chipPart = circuit.parts.find(part => part.model.is === 'chip') as (IBaseHalfBoardCircuitPart & { readonly model: { readonly is: 'chip'; readonly chip: BaseHalfBoardChipKind; readonly clock: number } }) | undefined;
	const clock = chipPart?.model.clock ?? 1;
	const serialMost = options.serialMost ?? Infinity;
	const findings: { readonly finding: IBaseHalfBoardRunFinding; readonly pins: readonly string[] }[] = [];
	const found = (finding: IBaseHalfBoardRunFinding, pins: readonly string[]) => {
		if (!findings.some(other => other.finding.kind === finding.kind && other.finding.where === finding.where) && findings.length < BASEHALF_BOARD_RUN_LIST_MOST) {
			findings.push({ finding, pins });
		}
	};
	const nodeOf = (part: IBaseHalfBoardCircuitPart, pin: string) => part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
	const nodeOfChipPin = (pin: string) => nodeOf(chipPart!, pin);
	// The nets that another part of the circuit is on. A net with the chip alone on it leads off the board, through a
	// connector or a test point, and what comes in there is not the circuit's to hold.
	const held = new Set(circuit.parts.filter(part => part !== chipPart).flatMap(part => [...part.nodes.values()]));
	const buttons = circuit.parts.filter(part => part.model.is === 'button').map(part => part.name);

	// Before anything runs: the supplies. A part that has none drives nothing and runs nothing.
	let state: IBaseHalfBoardCircuitState = solveBaseHalfBoardCircuit(circuit, new Map(), new Set());
	const hasPower = (part: IBaseHalfBoardCircuitPart, what: string): boolean => {
		let has = true;
		for (const [pin, wanted] of [['VCC', 'high'], ['GND', 'low']] as const) {
			if (state.level(nodeOf(part, pin)) !== wanted) {
				has = false;
				const where = `${part.name}.${pin}`;
				found({ kind: 'no power', where, message: `${where} does not reach a ${wanted} level, so ${what} has no power and does not run.` }, [where]);
			}
		}
		return has;
	};
	const powered = chipPart ? hasPower(chipPart, 'the microcontroller') : true;

	// What the pins of the clocks and of the logic do, by their parts, as the circuit takes it.
	const others = new Map<string, Map<string, BaseHalfBoardPinState>>();
	const logics: IRunningLogic[] = [];
	const clocks: IRunningClock[] = [];
	const resets: IRunningReset[] = [];
	if (powered) {
		for (const part of circuit.parts) {
			const netlist = part.model.is === 'logic' ? options.netlists?.get(part.name) : undefined;
			if (part.model.is !== 'logic' || !netlist || !hasPower(part, 'the logic')) {
				continue;
			}
			const logic = new BaseHalfBoardLogic(netlist);
			const named = (ports: readonly string[]) => ports.filter(port => part.nodes.has(port)).map(pin => ({ pin, node: nodeOf(part, pin) }));
			const does = new Map<string, BaseHalfBoardPinState>();
			others.set(part.name, does);
			const outputs = named(logic.outputs);
			logics.push({ part, logic, inputs: named(logic.inputs), outputs, does, stopped: false, unknownSince: new Map(outputs.map(output => [output.pin, 0])) });
			// An input of the module that no pin of the part names is read as not known, for good.
			for (const port of logic.inputs) {
				if (!part.nodes.has(port)) {
					const where = `${part.name}.${port}`;
					found({ kind: 'floating', where, message: `The module's input "${port}" is named by no pin of "${part.name}", so the logic reads it as not known for the whole run: name it in the part's "pins" and connect it, or take the port out of the description.` }, []);
				}
			}
		}
		// The nets that anything but an input of logic is on, and those that are watched: a clock on another net is quiet.
		const loud = new Set<string>(options.watch ?? []);
		for (const part of circuit.parts) {
			const running = logics.find(each => each.part === part);
			for (const [pin, node] of part.nodes) {
				if (part.model.is !== 'clock' && !running?.inputs.some(input => input.pin === pin)) {
					loud.add(node);
				}
			}
		}
		for (const part of circuit.parts) {
			if (part.model.is === 'clock' && hasPower(part, 'the clock')) {
				const out = nodeOf(part, 'OUT');
				const alone = circuit.parts.filter(other => other.model.is === 'clock' && nodeOf(other, 'OUT') === out).length === 1;
				clocks.push({ part, half: 1 / (2 * part.model.hertz), edges: 0, high: false, quiet: alone && !loud.has(out) });
				others.set(part.name, new Map([['OUT', 'low']]));
			}
			if (part.model.is === 'reset' && hasPower(part, 'the reset')) {
				resets.push({ part, until: part.model.seconds, released: false });
				others.set(part.name, new Map([['OUT', 'low']]));
			}
		}
	}

	const lights = new Map<string, Trace>(circuit.parts.filter(part => part.model.is === 'led').map(part => [part.name, new Trace(true)]));
	const serial = new Map<string, { baud: number; text: string; sent: number }>();
	const pressed = new Set<string>();
	// The nets a pin of the chip or an output of logic is on, each with what it did.
	const nets = new Map<string, Trace>();
	const traceOf = (node: string) => {
		let trace = nets.get(node);
		if (!trace) {
			trace = new Trace(false);
			nets.set(node, trace);
		}
		return trace;
	};
	// What is watched: a net by its name, a signal of logic by its part and its name.
	const watched = new Map<string, { changes: number; last: string | number | null | undefined; readonly at: [number, string | number | null][] }>();
	const watchedNets: string[] = [];
	const watchedSignals = new Map<IRunningLogic, { readonly name: string; readonly signal: string }[]>();
	for (const name of options.watch ?? []) {
		const dot = name.indexOf('.');
		const logic = dot > 0 ? logics.find(each => each.part.name === name.slice(0, dot)) : undefined;
		if (circuit.nets.includes(name)) {
			watchedNets.push(name);
		} else if (logic && logic.logic.width(name.slice(dot + 1)) > 0) {
			watchedSignals.set(logic, [...watchedSignals.get(logic) ?? [], { name, signal: name.slice(dot + 1) }]);
		} else {
			continue;
		}
		watched.set(name, { changes: 0, last: undefined, at: [] });
	}
	const watch = (name: string, value: string | number | null, at: number) => {
		const of = watched.get(name)!;
		if (of.last === value) {
			return;
		}
		// What it is at the start is where it begins, and no change.
		if (of.last !== undefined) {
			of.changes++;
		}
		of.last = value;
		if (of.at.length < BASEHALF_BOARD_RUN_LIST_MOST) {
			of.at.push([seconds(at), value]);
		}
	};
	// The pins that read a net nothing holds: a finding once the firmware reads one of them.
	let floating = new Set<string>();
	let chip: IBaseHalfBoardChip | undefined;
	/** The time the board was last advanced to, the moment that is being worked out, and whether the run has ended in its report. */
	let time = 0;
	let moment = 0;
	let inChip = false;
	let reported: IBaseHalfBoardRunReport | undefined;
	const now = () => inChip && chip ? chip.cycles / clock : moment;
	/** Whether the circuit as it was last worked out is behind what a quiet clock has done since. */
	let behind = false;

	/** Gives the logic the levels of its inputs and lets it settle. Answers whether an output changed what it does. */
	const runLogic = (): boolean => {
		let changed = false;
		for (const each of logics) {
			if (each.stopped) {
				continue;
			}
			for (const input of each.inputs) {
				const level = state.level(input.node);
				each.logic.set(input.pin, level === 'high' ? 1 : level === 'low' ? 0 : BASEHALF_BOARD_LOGIC_UNKNOWN);
			}
			changed = takeLogic(each) || changed;
		}
		return changed;
	};
	/** Lets a logic part settle and takes what its outputs do. Answers whether one changed. */
	const takeLogic = (each: IRunningLogic): boolean => {
		if (!each.logic.settle()) {
			each.stopped = true;
			each.does.clear();
			found({ kind: 'unsettled', where: each.part.name, at: seconds(now()), message: `The logic of "${each.part.name}" does not come to rest: its registers clock each other without end. It is stopped, and its outputs drive nothing.` }, []);
			return true;
		}
		let changed = false;
		for (const output of each.outputs) {
			const value = each.logic.output(output.pin);
			const does: BaseHalfBoardPinState = value === 1 ? 'high' : value === 0 ? 'low' : 'input';
			if (each.does.get(output.pin) !== does) {
				each.does.set(output.pin, does);
				changed = true;
				if (does === 'input') {
					each.unknownSince.set(output.pin, now());
				} else {
					each.unknownSince.delete(output.pin);
				}
			}
		}
		for (const { name, signal } of watchedSignals.get(each) ?? []) {
			watch(name, each.logic.value(signal) ?? null, now());
		}
		return changed;
	};

	const solve = () => {
		behind = false;
		const states = new Map<string, BaseHalfBoardPinState>();
		for (const pin of chip?.pins ?? []) {
			states.set(pin, chip!.pin(pin));
		}
		// The circuit and the logic change each other until both rest: an output of logic may be an input of logic.
		state = solveBaseHalfBoardCircuit(circuit, states, pressed, others);
		for (let round = 0; logics.length > 0 && runLogic(); round++) {
			if (round === ROUNDS) {
				for (const each of logics) {
					if (!each.stopped) {
						each.stopped = true;
						each.does.clear();
						found({ kind: 'unsettled', where: each.part.name, at: seconds(now()), message: `The logic of "${each.part.name}" and the circuit around it do not come to rest: an output changes an input that changes it back, without a register between. It is stopped, and its outputs drive nothing.` }, []);
					}
				}
			}
			state = solveBaseHalfBoardCircuit(circuit, states, pressed, others);
		}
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
					const where = `${chipPart!.name}.${pin}`;
					found({ kind: 'unknown', where, at: seconds(at), message: `${where} reads the net "${node}", which is held high and low at once, both weakly: its level is not known without the voltages.` }, [where]);
				}
				chip!.setInput(pin, level === 'high');
			} else if (chipPart!.nodes.has(pin)) {
				traceOf(node).set(level === 'high', at);
			}
		}
		for (const each of logics) {
			for (const output of each.outputs) {
				traceOf(output.node).set(state.level(output.node) === 'high', at);
			}
		}
		for (const [name, trace] of lights) {
			trace.set(state.lit.has(name), at);
		}
		for (const net of watchedNets) {
			watch(net, state.level(net), at);
		}
	};

	/** The output of logic that is not known on the net of a pin, if there is one. */
	const unknownOn = (node: string): string | undefined => {
		for (const each of logics) {
			const output = each.outputs.find(one => one.node === node && each.logic.output(one.pin) === BASEHALF_BOARD_LOGIC_UNKNOWN);
			if (output) {
				return `${each.part.name}.${output.pin}`;
			}
		}
		return undefined;
	};

	if (powered && chipPart) {
		chip = makeChip(chipPart.model.chip, clock, firmware ?? new Uint8Array(0), {
			pinsChanged: solve,
			read: pins => {
				for (const pin of pins) {
					// A pin that the chip itself has taken since, as its serial port takes its sending pin, reads nothing of the net.
					if (floating.has(pin) && chip!.pin(pin) === 'input') {
						const where = `${chipPart.name}.${pin}`;
						const from = unknownOn(nodeOfChipPin(pin));
						found(from
							? { kind: 'unknown', where, at: seconds(now()), message: `The firmware reads ${where}, and ${from}, the output of logic on its net "${nodeOfChipPin(pin)}", is not known: a register it comes from was never reset or written with a known value.` }
							: { kind: 'floating', where, at: seconds(now()), message: `The firmware reads ${where}, and nothing holds its net "${nodeOfChipPin(pin)}" to a level: no driver, no resistor to one, and no pull-up.` }, [where]);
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
	}
	if (powered) {
		solve();
	}

	/** Runs the chip up to a time. */
	const runChip = (to: number) => {
		if (chip) {
			inChip = true;
			try {
				chip.run(Math.round(to * clock));
			} finally {
				inChip = false;
			}
		}
	};
	/** An edge of a clock, at the moment that is being worked out. */
	const tick = (each: IRunningClock) => {
		each.edges++;
		each.high = !each.high;
		others.get(each.part.name)!.set('OUT', each.high ? 'high' : 'low');
		if (!each.quiet) {
			solve();
			return;
		}
		// Only inputs of logic are on this clock's net: they are given the edge, and the circuit is worked out only when an output changed.
		const node = nodeOf(each.part, 'OUT');
		let changed = false;
		for (const logic of logics) {
			if (logic.stopped) {
				continue;
			}
			let on = false;
			for (const input of logic.inputs) {
				if (input.node === node) {
					logic.logic.set(input.pin, each.high ? 1 : 0);
					on = true;
				}
			}
			changed = (on && takeLogic(logic)) || changed;
		}
		if (changed) {
			solve();
		} else {
			behind = true;
		}
	};
	/** The circuit as it is now, worked out again where a quiet clock has gone on since. */
	const current = () => {
		if (behind) {
			solve();
		}
		return state;
	};

	/** The logic parts with outputs that are not known now: which outputs, since when, and why as far as the logic says it of itself. */
	const unknown = (): IBaseHalfBoardRunUnknown[] => {
		current();
		const parts: IBaseHalfBoardRunUnknown[] = [];
		for (const each of logics) {
			if (each.stopped) {
				continue;
			}
			const outputs = each.outputs.filter(output => each.logic.output(output.pin) === BASEHALF_BOARD_LOGIC_UNKNOWN).map(output => ({ pin: output.pin, since: seconds(each.unknownSince.get(output.pin) ?? 0) }));
			if (outputs.length === 0) {
				continue;
			}
			const lost = new Set(each.logic.unknownInputs());
			const inputs = each.inputs.filter(input => lost.has(input.pin));
			const registers = each.logic.unknownRegisters();
			const said = (list: readonly string[]) => list.length > 3 ? `${list.slice(0, 3).join(', ')}, and ${list.length - 3} more` : list.join(', ');
			const why = inputs.length > 0
				? `Of the logic's inputs, ${said(inputs.map(input => `"${input.pin}" (the net "${input.node}")`))} ${inputs.length === 1 ? 'is' : 'are'} not known: nothing holds ${inputs.length === 1 ? 'its net' : 'their nets'} to a level.`
				: registers.length > 0
					? `${registers.length === 1 ? 'The register' : 'The registers'} ${said(registers.map(register => `${register.name ? `"${register.name}"` : 'without a name'}${register.source ? ` (${register.source})` : ''}`))} ${registers.length === 1 ? 'holds' : 'hold'} no known value: ${registers.length === 1 ? 'it was' : 'they were'} never reset or written with a known value.`
					: 'An input that no pin names, or a value the description never gives, is behind it.';
			parts.push({ part: each.part.name, outputs, why });
		}
		return parts;
	};

	const report = (): IBaseHalfBoardRunReport => {
		const ran = time;
		moment = ran;
		current();
		// An output of logic that is still not known when the run ends: since when, and by what the logic says of itself.
		for (const each of unknown()) {
			for (const output of each.outputs) {
				const where = `${each.part}.${output.pin}`;
				found({ kind: 'unknown', where, at: output.since, message: `${where} is not known ${output.since > 0 ? `from ${output.since} s to` : 'from the start to'} the end of the run. ${each.why}` }, [where]);
			}
		}
		const lightReport: Record<string, IBaseHalfBoardRunLight> = {};
		for (const [name, trace] of lights) {
			const times = trace.times;
			const ended = trace.end(ran);
			lightReport[name] = ended.frequency !== undefined && ended.frequency > FAST
				? { times, frequency: hertz(ended.frequency), duty: Number((ended.duty ?? 0).toFixed(3)) }
				: { times, on: ended.spans };
		}
		// Every net that a pin of the chip or an output of logic drove is said, one that never rose with no rise.
		const netReport: Record<string, IBaseHalfBoardRunNet> = {};
		for (const name of circuit.nets) {
			const trace = nets.get(name);
			if (!trace) {
				continue;
			}
			const rises = trace.times;
			const ended = trace.end(ran);
			netReport[name] = ended.regular && ended.frequency !== undefined ? { rises, frequency: hertz(ended.frequency), duty: Number((ended.duty ?? 0).toFixed(3)) } : { rises };
		}
		return {
			ok: powered && findings.length === 0,
			ran,
			...chipPart ? { chip: { part: chipPart.name, is: chipPart.model.chip, clock } } : {},
			...logics.length > 0 ? { logic: Object.fromEntries(logics.map(each => [each.part.name, { gates: each.logic.gates, registers: each.logic.registers, edges: each.logic.edges }])) } : {},
			serial: [...serial].map(([pin, line]) => ({ pin, baud: line.baud, text: line.text.length > serialMost ? line.text.slice(-serialMost) : line.text })),
			lights: lightReport,
			nets: netReport,
			...watched.size > 0 ? { watched: Object.fromEntries([...watched].map(([name, of]) => [name, { changes: of.changes, at: of.at }])) } : {},
			findings: findings.map(found => found.finding),
			notModelled: BASEHALF_BOARD_RUN_NOT_MODELLED
		};
	};

	const change = (part: string, down: boolean): boolean => {
		if (!powered || reported || !buttons.includes(part) || pressed.has(part) === down) {
			return false;
		}
		const before = current();
		const levels = circuit.nets.map(net => before.level(net));
		if (down) {
			pressed.add(part);
		} else {
			pressed.delete(part);
		}
		moment = Math.max(time, chip ? chip.cycles / clock : 0);
		solve();
		return circuit.nets.some((net, index) => state.level(net) !== levels[index]);
	};

	return {
		chip: chipPart && { part: chipPart.name, is: chipPart.model.chip, clock },
		powered,
		lights: [...lights.keys()],
		buttons,
		get time() {
			return time;
		},
		advance(to: number): void {
			if (!powered || reported || !(to > time)) {
				return;
			}
			// From one edge of a clock to the next, in the order of their times; the chip runs up to each.
			for (; ;) {
				let next: IRunningClock | undefined;
				let at = Infinity;
				for (const each of clocks) {
					const edge = (each.edges + 1) * each.half;
					if (edge < at) {
						at = edge;
						next = each;
					}
				}
				// A reset is let go at its time, before a clock's edge at the same time.
				const reset = resets.find(each => !each.released && each.until <= at && each.until <= to);
				if (reset) {
					runChip(reset.until);
					moment = reset.until;
					reset.released = true;
					others.get(reset.part.name)!.set('OUT', 'high');
					solve();
					continue;
				}
				if (!next || at > to) {
					break;
				}
				runChip(at);
				moment = at;
				tick(next);
			}
			runChip(to);
			moment = to;
			time = to;
		},
		press: part => change(part, true),
		release: part => change(part, false),
		lit: light => current().lit.has(light),
		litFor: light => {
			current();
			return lights.get(light)?.onFor(time) ?? 0;
		},
		litTimes: light => {
			current();
			return lights.get(light)?.times ?? 0;
		},
		level: net => current().level(net),
		get serial() {
			return [...serial].map(([pin, line]) => ({ pin, baud: line.baud, text: line.text.length > serialMost ? line.text.slice(-serialMost) : line.text, sent: line.sent }));
		},
		get findings() {
			return findings.map(found => ({ ...found.finding, pins: found.pins }));
		},
		get unknown() {
			return unknown();
		},
		report: () => reported ??= report()
	};
}

/**
 * Runs a board for a time of the chip's own, with the presses of the
 * request, and reports what it did. A circuit whose chip has no power is
 * reported without a run.
 */
export function runBaseHalfBoard(circuit: IBaseHalfBoardCircuit, firmware: Uint8Array | undefined, makeChip: BaseHalfBoardChipMaker, request: IBaseHalfBoardRunRequest, options: IBaseHalfBoardRunnerOptions = {}): IBaseHalfBoardRunReport {
	const runner = startBaseHalfBoardRun(circuit, firmware, makeChip, options);
	const presses: { part: string; at: number; changed: boolean }[] = [];
	// The moments a button changes, in order; the chip runs from one to the next.
	const moments = request.presses.flatMap(press => [{ at: press.at, part: press.part, down: true }, { at: press.at + press.for, part: press.part, down: false }])
		.filter(moment => moment.at < request.for)
		.sort((a, b) => a.at - b.at || Number(a.down) - Number(b.down));
	for (const moment of moments) {
		runner.advance(moment.at);
		if (moment.down) {
			presses.push({ part: moment.part, at: moment.at, changed: runner.press(moment.part) });
		} else {
			runner.release(moment.part);
		}
	}
	runner.advance(request.for);
	const report = runner.report();
	return presses.length > 0 ? { ...report, presses } : report;
}
