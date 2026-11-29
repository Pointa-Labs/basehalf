/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardI2cBus, BaseHalfBoardI2cDevice, IBaseHalfBoardI2cTransfer, IBaseHalfBoardRunDevice, baseHalfBoardI2cAddressText } from './basehalfBoardBus.js';
import { BASEHALF_BOARD_CHIP_PINS, BaseHalfBoardChipKind, BaseHalfBoardLevel, BaseHalfBoardPinState, BaseHalfBoardRunFindingKind, IBaseHalfBoardCircuit, IBaseHalfBoardCircuitPart, IBaseHalfBoardCircuitState, baseHalfBoardLoneNode, baseHalfBoardSupplyVolts, solveBaseHalfBoardCircuit } from './basehalfBoardCircuit.js';
import { BaseHalfBoardCurrents, IBaseHalfBoardRunCurrents } from './basehalfBoardCurrents.js';
import { BASEHALF_BOARD_LOGIC_UNKNOWN, BaseHalfBoardLogic, IBaseHalfBoardNetlist } from './basehalfBoardLogic.js';
import { BASEHALF_BOARD_CHIP_FIGURES, BASEHALF_BOARD_USB_SINK_OHMS, baseHalfBoardInputLevels, baseHalfBoardUsbSinks } from './basehalfBoardRatings.js';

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
	/**
	 * The chip's own I2C hardware, as the master of its bus
	 * (docs/specs/board-running.md, "The buses"): a start, at the speed of
	 * the bus's clock in hertz; then an address, to write or to read, which
	 * answers whether a part acknowledged it; then bytes, each of which
	 * answers what the bus gave: whether a byte written was acknowledged,
	 * and the byte that was read, which the chip acknowledges or not; and
	 * the stop.
	 */
	i2cStart(hertz: number): void;
	i2cAddress(address: number, read: boolean): boolean;
	i2cWrite(byte: number): boolean;
	i2cRead(acknowledged: boolean): number;
	i2cStop(): void;
	/** The chip's own SPI hardware, as the master, sends a byte at a speed in hertz. Answers the byte that comes in. */
	spi(out: number, hertz: number): number;
	/**
	 * The chip measures a voltage against a reference in volts, or against
	 * its supply when it gives none, in so many steps: the voltage of a pin,
	 * by the pin's name, or one inside the chip, in volts. Answers the
	 * reading: a whole number from 0 up to one less than the steps.
	 */
	measure(of: string | number, reference: number | undefined, steps: number): number;
	/**
	 * A byte that was sent to the chip's serial input has arrived. Its
	 * receiver took it, or was off and lost it. `port` is the serial port's
	 * place in the chip's list of its ports: the first where it is left out.
	 */
	received(byte: number, taken: boolean, port?: number): void;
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
	/**
	 * For a chip with a serial port of its own: bytes arrive at the serial
	 * input of the port at `port` in its list (the first where it is left
	 * out) from now on, one after the other, each in the time of a character
	 * at the speed the firmware has set for that port. It tells of each as
	 * it has arrived.
	 */
	receive?(bytes: readonly number[], port?: number): void;
	/**
	 * The pins the chip's own hardware reads at every moment now, without the
	 * firmware reading a port: its serial input while its receiver is on
	 * (D175). It tells `pinsChanged` when this changes.
	 */
	reading?(): readonly string[];
}

/** Makes the chip of a board, with its firmware loaded, to tell these events. */
export type BaseHalfBoardChipMaker = (kind: BaseHalfBoardChipKind, clock: number, firmware: Uint8Array, events: IBaseHalfBoardChipEvents) => IBaseHalfBoardChip;

export interface IBaseHalfBoardPress {
	readonly part: string;
	/** When it is pressed, and for how long, in seconds. */
	readonly at: number;
	readonly for: number;
}

/**
 * Text sent to the chip's serial input at a time, in seconds: at the port
 * whose receiving pin `pin` names by the chip's own name (`PJ0`), or at the
 * chip's first port where it names none.
 */
export interface IBaseHalfBoardSend {
	readonly at: number;
	readonly text: string;
	readonly pin?: string;
}

export interface IBaseHalfBoardRunRequest {
	/** How long the board runs, in seconds of the chip's time. */
	readonly for: number;
	readonly presses: readonly IBaseHalfBoardPress[];
	/** What is sent to the chip's serial input, and when. */
	readonly serial?: readonly IBaseHalfBoardSend[];
	/** The voltage given to each pin the chip measures, by the pin as `PART.PIN`. */
	readonly analog?: ReadonlyMap<string, number>;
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
	/** When it was first so, in seconds: 0 for what is so before the run begins (D175). */
	readonly at: number;
	readonly message: string;
}

/** A finding as it is found: one that is so before the run has no time yet, and is at 0. */
type IFound = Omit<IBaseHalfBoardRunFinding, 'at'> & { readonly at?: number };

export interface IBaseHalfBoardRunLight {
	/** How many times it came on. */
	readonly times: number;
	/** The spans it was on, in seconds, for a light that changes slowly. */
	readonly on?: readonly (readonly [number, number])[];
	/**
	 * For a light that changes fast: how often it comes on in a second, and
	 * the share of the time it is on, both over the span from its first coming
	 * on to its last, `from` to `to` (D175).
	 */
	readonly frequency?: number;
	readonly duty?: number;
	readonly from?: number;
	readonly to?: number;
}

export interface IBaseHalfBoardRunNet {
	readonly rises: number;
	/**
	 * Where its rises are evenly spaced: how many in a second, and the share
	 * of the time it is high, both over the span from its first rise to its
	 * last, `from` to `to` (D175).
	 */
	readonly frequency?: number;
	readonly duty?: number;
	readonly from?: number;
	readonly to?: number;
	/** For a net of a line of the chip's own serial or bus hardware that sent on it: that the bytes are in their own list. */
	readonly note?: string;
}

/** The traffic of the chip's I2C bus: its pins, the speed the firmware set, how many transfers there were, and the first of them. */
export interface IBaseHalfBoardRunI2c {
	readonly sda: string;
	readonly scl: string;
	readonly hertz: number;
	readonly count: number;
	readonly transfers: readonly IBaseHalfBoardI2cTransfer[];
}

/** The traffic of the chip's SPI bus: its pins, the speed, how many bytes it sent, and the first of them, each with the byte that came in. */
export interface IBaseHalfBoardRunSpi {
	readonly mosi: string;
	readonly miso: string;
	readonly sck: string;
	readonly hertz: number;
	readonly count: number;
	readonly bytes: readonly { readonly at: number; readonly out: number; readonly in: number }[];
}

/** A pin the chip measures: what it was given, and what the chip read of it. */
export interface IBaseHalfBoardRunAnalog {
	/** The voltage the request gave it, or else the circuit's voltage it was last read at, where the currents are worked out. */
	readonly volts?: number;
	/** The reference it was last read against, in volts. */
	readonly against?: number;
	/** How many times it was measured, and what it last read. */
	readonly times: number;
	readonly reads?: number;
	/** That it read 0 for want of a voltage, and how one is given. */
	readonly note?: string;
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
	/** Each text that was sent to the chip's serial input, with how many of its bytes the receiver took. */
	readonly serialIn?: readonly { readonly pin: string; readonly at: number; readonly text: string; readonly taken: number }[];
	readonly lights: Readonly<Record<string, IBaseHalfBoardRunLight>>;
	readonly nets: Readonly<Record<string, IBaseHalfBoardRunNet>>;
	/** What the chip's own bus hardware sent, once it sent something. */
	readonly i2c?: IBaseHalfBoardRunI2c;
	readonly spi?: IBaseHalfBoardRunSpi;
	/** The parts on the I2C bus by their names, for a board that has some. */
	readonly devices?: Readonly<Record<string, IBaseHalfBoardRunDevice>>;
	/** The pins that were given a voltage or were measured, each as `PART.PIN`. */
	readonly analog?: Readonly<Record<string, IBaseHalfBoardRunAnalog>>;
	/** The currents of the run, for a board with a supply. */
	readonly currents?: IBaseHalfBoardRunCurrents;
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
	/** The voltage given to each pin the chip measures, by the pin as `PART.PIN`. A pin that is measured and has none reads the circuit's voltage, or 0. */
	readonly analog?: ReadonlyMap<string, number>;
	/** The temperature of the air around the board, in degrees Celsius, at which the heat a regulator takes is rated: 25 unless given. */
	readonly ambient?: number;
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
	/**
	 * Sends text to the chip's serial input from now on, a character a byte:
	 * at the port whose receiving pin `pin` names by the chip's own name, or
	 * at its first port. Answers whether the chip has such a serial port to
	 * take it; one that has none, a chip without power, and a board without
	 * a chip take nothing.
	 */
	send(text: string, pin?: string): boolean;
	/** Whether a light is on now: while it carries 1 mA or more where the currents are worked out, and by its levels where they are not. */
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
/** What a run whose currents are worked out does not model: what a solve at rest leaves out. */
export const BASEHALF_BOARD_RUN_NOT_MODELLED_AT_REST = 'What changes in time within a state (a capacitor that charges, the rush of current when the power comes on), signals that alternate, the figures of parts away from 25 \u00b0C, the timing of parts other than the microcontroller, and whether the copper joins the nets.';

/** A time in seconds as a report writes it: to a millionth. */
function seconds(value: number): number {
	return Math.round(value * 1e6) / 1e6;
}

/** How often something happens in a second, with four figures. */
function hertz(value: number): number {
	return Number(value.toPrecision(4));
}

/**
 * What a thing that is on and off did: the times it came on, and for a
 * regular one how often and how much of the time, both over the span from
 * its first coming on to its last (D175).
 */
class Trace {
	private readonly spans: [number, number][] = [];
	private count = 0;
	private since: number | undefined;
	private total = 0;
	private first: number | undefined;
	private last: number | undefined;
	/** How long it had been on when it first came on, and when it last came on: what lies between is its time on within the span. */
	private totalAtFirst = 0;
	private totalAtLast = 0;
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
			if (this.first === undefined) {
				this.first = at;
				this.totalAtFirst = this.total;
			}
			this.last = at;
			this.totalAtLast = this.total;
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

	/**
	 * Ends the trace at the end of the run: its spans, and over the span from
	 * its first coming on to its last its frequency and its duty, the share
	 * of that span it was on.
	 */
	end(at: number): { readonly spans: readonly (readonly [number, number])[]; readonly frequency: number | undefined; readonly duty: number | undefined; readonly from: number | undefined; readonly to: number | undefined; readonly regular: boolean } {
		this.set(false, at);
		const span = this.last !== undefined && this.first !== undefined ? this.last - this.first : 0;
		const frequency = this.count >= 3 && span > 0 ? (this.count - 1) / span : undefined;
		// Regular: no gap between two comings-on differs from another by more than a hundredth.
		const regular = frequency !== undefined && this.longest - this.shortest <= this.longest * 0.01;
		// It is off just before it comes on, so what it was on between its first and its last coming on is the difference.
		const duty = frequency !== undefined ? (this.totalAtLast - this.totalAtFirst) / span : undefined;
		return { spans: this.spans, frequency, duty, from: this.first, to: this.last, regular };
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

/** Ohms in words: `330 ohms`, `5.1 kilohms`, `1 megohms`. */
function ohmsText(ohms: number): string {
	const three = (value: number) => Number(value.toPrecision(3));
	return ohms >= 1e6 ? `${three(ohms / 1e6)} megohms` : ohms >= 1e3 ? `${three(ohms / 1e3)} kilohms` : `${three(ohms)} ohms`;
}

/** A list of names in words: "R3", "R3 and R5", "R3, R5, and R6". */
function listed(names: readonly string[]): string {
	return names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

/**
 * The circuit a run runs (docs/specs/board-running.md, "A USB-C sink"): the
 * board's, where a supply that names the CC pins of a USB-C receptacle
 * gives nothing above 0 V while neither pin has its Rd to the ground: a
 * whole resistance there within the range of a sink's. Each CC pin without
 * it is the finding `no pull-down`, before the run.
 */
function sinkCircuit(board: IBaseHalfBoardCircuit, found: (finding: IFound, pins: readonly string[]) => void, said: (node: string) => string): IBaseHalfBoardCircuit {
	const silent = new Set<string>();
	const sink = ohmsText(BASEHALF_BOARD_USB_SINK_OHMS);
	for (const { part, detects, range, pins } of baseHalfBoardUsbSinks(board)) {
		const lacking = pins.filter(pin => !pin.held);
		if (lacking.length === pins.length) {
			silent.add(part);
		}
		const within = `the ${ohmsText(range[0])} to ${ohmsText(range[1])} of ${detects ? 'the Rd of a sink that detects the current a charger offers' : 'a sink\'s Rd'}`;
		for (const pin of lacking) {
			const where = `${part}.${pin.pin}`;
			const other = `${part}.${pins.find(each => each !== pin)!.pin}`;
			const what = pin.grounded ? `is on the ground itself, where a sink holds it through ${sink}`
				: pin.ohms !== undefined ? `has ${ohmsText(pin.ohms)} to the ground through ${listed(pin.resistors)}, outside ${within}`
					: `is ${said(pin.node)}, with no resistor to the ground`;
			found({
				kind: 'no pull-down', where, message: lacking.length === pins.length
					? `${where} ${what}, and ${other} has no resistor of ${sink} to the ground either: a USB-C charger gives VBUS only to a sink that holds a CC pin to the ground through ${sink}, its Rd in the USB Type-C Specification, so ${part} gives nothing. A resistor of ${sink} from each CC pin to the ground lets it give, either way round the plug is put in.`
					: `${where} ${what}, and ${other} has its resistor: a USB-C plug meets one CC pin, by the way round it is put in, so a charger gives VBUS one way round and not the other. A resistor of ${sink} from ${where} to the ground lets it give either way round.`
			}, [where]);
		}
	}
	return silent.size === 0 ? board : {
		...board,
		parts: board.parts.map(part => part.model.is === 'supply' && silent.has(part.name) ? { ...part, model: { ...part.model, volts: new Map([...part.model.volts].filter(([, volts]) => volts === 0)) } } : part)
	};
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
export function startBaseHalfBoardRun(board: IBaseHalfBoardCircuit, firmware: Uint8Array | undefined, makeChip: BaseHalfBoardChipMaker, options: IBaseHalfBoardRunnerOptions = {}): IBaseHalfBoardRunner {
	const findings: { readonly finding: IBaseHalfBoardRunFinding; readonly pins: readonly string[] }[] = [];
	// A finding that is so before the run begins is so from its start, at 0 (D175).
	const found = (finding: IFound, pins: readonly string[]) => {
		if (!findings.some(other => other.finding.kind === finding.kind && other.finding.where === finding.where) && findings.length < BASEHALF_BOARD_RUN_LIST_MOST) {
			findings.push({ finding: { kind: finding.kind, where: finding.where, at: finding.at ?? 0, message: finding.message }, pins });
		}
	};
	const said = (node: string) => node.startsWith('~') ? 'in no net' : `on the net "${node}"`;
	// Before anything runs: a USB-C receptacle gives only while a CC pin has its resistor to the ground, and the circuit
	// that is run is the board's with what gives nothing taken out.
	const circuit = sinkCircuit(board, found, said);
	const chipPart = circuit.parts.find(part => part.model.is === 'chip') as (IBaseHalfBoardCircuitPart & { readonly model: { readonly is: 'chip'; readonly chip: BaseHalfBoardChipKind; readonly clock: number } }) | undefined;
	const clock = chipPart?.model.clock ?? 1;
	const serialMost = options.serialMost ?? Infinity;
	const nodeOf = (part: IBaseHalfBoardCircuitPart, pin: string) => part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
	const nodeOfChipPin = (pin: string) => nodeOf(chipPart!, pin);
	// The nets that another part of the circuit is on. A net with the chip alone on it leads off the board, through a
	// connector or a test point, and what comes in there is not the circuit's to hold.
	const held = new Set(circuit.parts.filter(part => part !== chipPart).flatMap(part => [...part.nodes.values()]));
	const buttons = circuit.parts.filter(part => part.model.is === 'button').map(part => part.name);

	// Before anything runs: the supplies. A part that has none drives nothing and runs nothing.
	let state: IBaseHalfBoardCircuitState = solveBaseHalfBoardCircuit(circuit, new Map(), new Set());
	// A regulator's enable that no level reaches is on or off by chance: the run takes it as off. Whether one does is the
	// board's to say, as it is drawn with every supply giving: an enable on the VBUS of a receptacle that gives nothing is not open.
	const drawn = circuit === board ? state : solveBaseHalfBoardCircuit(board, new Map(), new Set());
	for (const part of circuit.parts) {
		if (part.model.is === 'regulator' && part.model.enable !== undefined && drawn.level(nodeOf(part, part.model.enable)) === 'none') {
			const where = `${part.name}.${part.model.enable}`;
			found({ kind: 'floating', where, message: `${where}, the enable of the regulator "${part.name}", is ${said(nodeOf(part, part.model.enable))}, which nothing holds to a level: a real regulator whose enable is left open is off where it holds the enable low inside, as the AP2112 does through 3 megohms, and may be on or off where it does not; the run takes it as off, so it gives nothing. Tie it to ${part.name}.VIN to keep it on, or hold it with a resistor and drive it from a pin.` }, [where]);
		}
	}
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

	// The currents of the board at rest in each state, where it has a supply and the circuit has the figures of its parts.
	const currents = circuit.electrical && circuit.parts.some(part => part.model.is === 'supply')
		? new BaseHalfBoardCurrents(circuit, circuit.electrical, { chip: chipPart, chipPowered: powered, quiet: new Set(clocks.filter(each => each.quiet).map(each => each.part.name)), ambient: options.ambient })
		: undefined;

	// The parts on the I2C bus: all of them for the report, and on the bus those that can answer.
	const chipPins = chipPart ? BASEHALF_BOARD_CHIP_PINS[chipPart.model.chip] : undefined;
	const chipPin = (pin: string) => `${chipPart!.name}.${pin}`;
	const devices: BaseHalfBoardI2cDevice[] = [];
	const onBus: BaseHalfBoardI2cDevice[] = [];
	const answering: BaseHalfBoardI2cDevice[] = [];
	for (const part of circuit.parts) {
		if (part.model.is !== 'i2c') {
			continue;
		}
		const lines = chipPins?.i2c;
		if (!chipPart || !lines) {
			// No fault of the board: nothing that is run addresses the part.
			devices.push(new BaseHalfBoardI2cDevice(part.name, part.model.address, part.model.registers, chipPart
				? `An ${chipPart.model.chip} is run without I2C hardware of its own, so "${part.name}" is never addressed: a bus that firmware makes by toggling pins is not decoded.`
				: `The board has no microcontroller, so "${part.name}" is never addressed.`));
			continue;
		}
		const device = new BaseHalfBoardI2cDevice(part.name, part.model.address, part.model.registers);
		devices.push(device);
		if (!powered) {
			continue;
		}
		const has = hasPower(part, 'the part on the I2C bus');
		const sda = nodeOf(part, 'SDA'), scl = nodeOf(part, 'SCL');
		const busSda = nodeOfChipPin(lines.sda), busScl = nodeOfChipPin(lines.scl);
		const never = `"${part.name}" is not on the bus and never answers.`;
		if (sda === busScl && scl === busSda && sda !== scl) {
			found({ kind: 'not on the bus', where: `${part.name}.SDA`, message: `The two lines of "${part.name}" are swapped: its SDA is ${said(sda)}, where ${chipPin(lines.scl)}, the SCL of the bus, is, and its SCL is ${said(scl)}, where ${chipPin(lines.sda)}, the SDA of the bus, is. ${never}` }, [`${part.name}.SDA`, `${part.name}.SCL`]);
			continue;
		}
		let on = true;
		for (const [pin, node, bus, busNode] of [['SDA', sda, lines.sda, busSda], ['SCL', scl, lines.scl, busScl]] as const) {
			if (node !== busNode) {
				on = false;
				found({ kind: 'not on the bus', where: `${part.name}.${pin}`, message: `${part.name}.${pin} is ${said(node)}, and ${chipPin(bus)}, the ${pin} of the bus, is ${said(busNode)}. ${never}` }, [`${part.name}.${pin}`]);
			}
		}
		if (!on) {
			continue;
		}
		const same = onBus.find(other => other.address === device.address);
		onBus.push(device);
		if (same) {
			found({ kind: 'same address', where: part.name, message: `"${part.name}" and "${same.name}" both have the address ${baseHalfBoardI2cAddressText(device.address)} on the bus of "${chipPart.name}": both answer at once, and what the chip reads is the two mixed.` }, []);
		}
		// A part without power is on the bus and answers nothing.
		if (has) {
			answering.push(device);
		}
	}
	const i2c = new BaseHalfBoardI2cBus(answering);
	const spi: { count: number; hertz: number; readonly bytes: { readonly at: number; readonly out: number; readonly in: number }[] } = { count: 0, hertz: 0, bytes: [] };
	// What the chip measures: the voltage each pin was given, and what was read of it.
	const supplyVolts = chipPart ? baseHalfBoardSupplyVolts(circuit, nodeOfChipPin('VCC')) : undefined;
	// A pin read the voltage it was given, or else the circuit's voltage of its net where the currents are worked out.
	const analog = new Map<string, { readonly given: number | undefined; read: number | undefined; against: number | undefined; times: number; reads: number | undefined; note: string | undefined }>();
	for (const [pin, volts] of options.analog ?? []) {
		analog.set(pin, { given: volts, read: undefined, against: undefined, times: 0, reads: undefined, note: undefined });
	}
	// The texts sent to the chip's serial inputs, each with the pin it arrives on, and for each byte of a port that has not
	// arrived yet the text it is of, by the port's place in the chip's list of its ports.
	const sent: { readonly at: number; readonly text: string; readonly pin: string; taken: number }[] = [];
	const arriving: { taken: number }[][] = (chipPins?.serial ?? []).map(() => []);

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
	// The pins that read a net nothing holds, and those whose net is at a voltage between the chip's thresholds: a finding once the firmware reads one of them.
	let floating = new Set<string>();
	let between = new Map<string, { readonly volts: number; readonly supply: number }>();
	let chip: IBaseHalfBoardChip | undefined;
	/** The time the board was last advanced to, the moment that is being worked out, and whether the run has ended in its report. */
	let time = 0;
	let moment = 0;
	let inChip = false;
	let reported: IBaseHalfBoardRunReport | undefined;
	const now = () => inChip && chip ? chip.cycles / clock : moment;
	/** Whether the circuit as it was last worked out is behind what a quiet clock has done since. */
	let behind = false;
	/** The lights that are lit now: by their currents where the state's are worked out, and by the levels otherwise. */
	let litNow: ReadonlySet<string> = state.lit;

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
		// The run is in this state of its currents from now on: a state that is new is worked out, once. Its lights are lit
		// by their currents where those are worked out, and by the levels where they are not.
		for (const { pins, ...finding } of currents?.enter(at, states, others, pressed, state) ?? []) {
			found({ ...finding, at: seconds(at) }, pins);
		}
		litNow = currents?.lit() ?? state.lit;
		floating = new Set();
		between = new Map();
		for (const [pin, does] of states) {
			const node = nodeOfChipPin(pin);
			const level: BaseHalfBoardLevel = state.level(node);
			if (does === 'input' || does === 'pullup') {
				// A pin that is in no net, or on a net that leads off the board, reads what comes: nothing is wrong with it.
				if (level === 'none' && held.has(node)) {
					floating.add(pin);
				}
				let high = level === 'high';
				// A net that two drivers fight over is found as their conflict, and not again here.
				if (level === 'unknown' && !state.conflicted(node)) {
					// Where the currents are worked out the net has a voltage, and the pin reads it against its thresholds.
					const volts = currents?.volts(node), supply = currents?.chipSupply();
					if (volts !== undefined && supply !== undefined && supply > 0) {
						const levels = baseHalfBoardInputLevels(BASEHALF_BOARD_CHIP_FIGURES[chipPart!.model.chip], supply);
						high = volts >= levels.high * supply;
						if (!high && volts > levels.low * supply) {
							between.set(pin, { volts, supply });
						}
					} else {
						const where = `${chipPart!.name}.${pin}`;
						found({ kind: 'unknown', where, at: seconds(at), message: `${where} reads the net "${node}", which is held high and low at once, both weakly: its level is not known without the voltages.` }, [where]);
					}
				}
				chip!.setInput(pin, high);
			} else if (chipPart!.nodes.has(pin)) {
				traceOf(node).set(level === 'high', at);
			}
		}
		// The chip's own hardware that reads a pin at every moment, as its serial receiver while it is on, reads it as a port
		// read does; a pin of it in no net is read too, since that one pin is read whatever else of its port is (D175).
		for (const pin of chip?.reading?.() ?? []) {
			const node = nodeOfChipPin(pin);
			if (states.get(pin) === 'input' && state.level(node) === 'none' && (held.has(node) || node.startsWith('~'))) {
				const where = `${chipPart!.name}.${pin}`;
				found({ kind: 'floating', where, at: seconds(at), message: `The serial receiver of "${chipPart!.name}" is on and reads ${where}, which is ${said(node)}, and nothing holds it to a level: no driver, no resistor to one, and no pull-up, so the receiver takes noise for bytes. Turn on the pin's own pull-up before the receiver, give its net a resistor to the supply, or connect it to the part that sends to it.` }, [where]);
			}
		}
		for (const each of logics) {
			for (const output of each.outputs) {
				traceOf(output.node).set(state.level(output.node) === 'high', at);
			}
		}
		for (const [name, trace] of lights) {
			trace.set(litNow.has(name), at);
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

	/**
	 * Whether the chip's I2C bus carries anything now: both of its lines are
	 * held high, by a resistor or by the pin's own pull-up. A line that is
	 * not is a finding. A line with no other part of the circuit on its net
	 * leads off the board, and what holds it there is not the circuit's.
	 */
	const carries = (): boolean => {
		const lines = chipPins?.i2c;
		if (!lines) {
			return false;
		}
		const circuitNow = current();
		let all = true;
		for (const [pin, line] of [[lines.sda, 'SDA'], [lines.scl, 'SCL']] as const) {
			const node = nodeOfChipPin(pin);
			if (held.has(node) && circuitNow.level(node) !== 'high') {
				all = false;
				found({ kind: 'no pull-up', where: chipPin(pin), at: seconds(now()), message: `${chipPin(pin)}, the ${line} of the I2C bus, is ${said(node)}, which nothing holds high: a line of this bus is only ever pulled low, so it needs a resistor from its net to a high level. No part answers on the bus until it has one.` }, [chipPin(pin)]);
			}
		}
		return all;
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
					const reading = between.get(pin);
					if (reading && chip!.pin(pin) !== 'high' && chip!.pin(pin) !== 'low') {
						const where = `${chipPart.name}.${pin}`;
						const levels = baseHalfBoardInputLevels(BASEHALF_BOARD_CHIP_FIGURES[chipPart.model.chip], reading.supply);
						const volts = (value: number) => `${Number(value.toPrecision(3))} V`;
						found({ kind: 'unknown', where, at: seconds(now()), message: `The firmware reads ${where}, and its net "${nodeOfChipPin(pin)}" is at ${volts(reading.volts)}, between the ${volts(levels.low * reading.supply)} up to which the pin reads low and the ${volts(levels.high * reading.supply)} from which it reads high at a supply of ${volts(reading.supply)}: its level is not known.` }, [where]);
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
			},
			i2cStart: hertz => i2c.start(Math.round(hertz)),
			i2cAddress: (address, read) => i2c.address(address, read, seconds(now()), carries()),
			i2cWrite: byte => i2c.write(byte),
			i2cRead: acknowledged => i2c.read(acknowledged),
			i2cStop: () => i2c.stop(),
			spi: (out, hertz) => {
				const lines = chipPins!.spi;
				const miso = lines ? nodeOfChipPin(lines.miso) : undefined;
				// No part on this bus is run: what comes in is what the net of MISO gives.
				const came = miso === undefined ? 0 : chipPart.nodes.has(lines!.miso) && miso === nodeOfChipPin(lines!.mosi) ? out : current().level(miso) === 'high' ? 0xff : 0;
				spi.count++;
				spi.hertz = Math.round(hertz);
				if (spi.bytes.length < BASEHALF_BOARD_RUN_LIST_MOST) {
					spi.bytes.push({ at: seconds(now()), out, in: came });
				}
				return came;
			},
			measure: (what, reference, steps) => {
				// The chip's supply is its VCC over its GND in the state of its currents, where they are worked out.
				const against = reference ?? currents?.chipSupply() ?? supplyVolts;
				// A voltage that is a whole count of steps is that count, whatever its last binary digits say.
				const reading = (volts: number) => against === undefined ? 0 : Math.min(steps - 1, Math.max(0, Math.floor(volts / against * steps + 1e-9)));
				if (typeof what === 'number') {
					// A voltage inside the chip is no pin of the board, and is not in the report.
					return reading(what);
				}
				const at = chipPin(what);
				const of = analog.get(at) ?? { given: undefined, read: undefined, against: undefined, times: 0, reads: undefined, note: undefined };
				analog.set(at, of);
				// A voltage the request gives takes the place of the circuit's.
				of.read = of.given === undefined ? currents?.volts(nodeOfChipPin(what)) : undefined;
				const volts = of.given ?? of.read;
				of.against = against;
				of.times++;
				of.reads = volts === undefined ? 0 : reading(volts);
				of.note = volts === undefined ? `No voltage was given for ${at}, so it reads 0: give one with "analog" in the request, as { "${at}": 1.65 }.`
					: against === undefined ? `The supply voltage of "${chipPart.name}" is not known, since no supply and no regulator holds its VCC, so ${at} reads 0.`
						: undefined;
				return of.reads;
			},
			received: (_byte, taken, port = 0) => {
				const of = arriving[port]?.shift();
				if (of && taken) {
					of.taken++;
				}
			}
		});
	}
	if (powered) {
		solve();
	} else {
		// A board whose microcontroller has no power stands as it is: its currents are those of its one state, before anything runs.
		for (const { pins, ...finding } of currents?.enter(0, new Map(), others, pressed, state) ?? []) {
			found(finding, pins);
		}
		litNow = currents?.lit() ?? state.lit;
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
		// A frequency and its duty are of one span, from the first rise to the last, which is said with them (D175).
		const regularly = (ended: ReturnType<Trace['end']>) => ({ frequency: hertz(ended.frequency!), duty: Number((ended.duty ?? 0).toFixed(3)), from: seconds(ended.from!), to: seconds(ended.to!) });
		const lightReport: Record<string, IBaseHalfBoardRunLight> = {};
		for (const [name, trace] of lights) {
			const times = trace.times;
			const ended = trace.end(ran);
			lightReport[name] = ended.frequency !== undefined && ended.frequency > FAST
				? { times, ...regularly(ended) }
				: { times, on: ended.spans };
		}
		// The lines of the chip's own serial and bus hardware that sent in the run, which a run does not move bit by bit (D165):
		// each such net says beside its rises where its bytes are.
		const sentOn = new Map<string, string>();
		const bitByBit = 'a run gives what the chip\'s serial and bus hardware sends as bytes, and does not move its line bit by bit.';
		for (const [where, line] of serial) {
			const pin = where.slice(where.indexOf('.') + 1);
			if (line.sent > 0 && chipPart?.nodes.has(pin)) {
				sentOn.set(nodeOfChipPin(pin), `${where} sent ${line.sent} ${line.sent === 1 ? 'byte' : 'bytes'} of the serial port, which are in "serial": ${bitByBit}`);
			}
		}
		if (spi.count > 0 && chipPins?.spi) {
			for (const pin of [chipPins.spi.mosi, chipPins.spi.sck]) {
				if (chipPart?.nodes.has(pin) && !sentOn.has(nodeOfChipPin(pin))) {
					sentOn.set(nodeOfChipPin(pin), `${chipPin(pin)} is a line of the SPI bus, whose ${spi.count} ${spi.count === 1 ? 'byte is' : 'bytes are'} in "spi": ${bitByBit}`);
				}
			}
		}
		if (i2c.used && chipPins?.i2c) {
			const count = i2c.report().count;
			for (const pin of [chipPins.i2c.sda, chipPins.i2c.scl]) {
				if (chipPart?.nodes.has(pin) && !sentOn.has(nodeOfChipPin(pin))) {
					sentOn.set(nodeOfChipPin(pin), `${chipPin(pin)} is a line of the I2C bus, whose ${count} ${count === 1 ? 'transfer is' : 'transfers are'} in "i2c": ${bitByBit}`);
				}
			}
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
			const note = sentOn.get(name);
			netReport[name] = { rises, ...ended.regular && ended.frequency !== undefined ? regularly(ended) : {}, ...note !== undefined ? { note } : {} };
		}
		return {
			ok: powered && findings.length === 0,
			ran,
			...chipPart ? { chip: { part: chipPart.name, is: chipPart.model.chip, clock } } : {},
			...logics.length > 0 ? { logic: Object.fromEntries(logics.map(each => [each.part.name, { gates: each.logic.gates, registers: each.logic.registers, edges: each.logic.edges }])) } : {},
			serial: [...serial].map(([pin, line]) => ({ pin, baud: line.baud, text: line.text.length > serialMost ? line.text.slice(-serialMost) : line.text })),
			...sent.length > 0 ? { serialIn: sent.map(each => ({ pin: chipPin(each.pin), at: each.at, text: each.text, taken: each.taken })) } : {},
			lights: lightReport,
			nets: netReport,
			...i2c.used && chipPins?.i2c ? { i2c: { sda: chipPin(chipPins.i2c.sda), scl: chipPin(chipPins.i2c.scl), ...i2c.report() } } : {},
			...spi.count > 0 && chipPins?.spi ? { spi: { mosi: chipPin(chipPins.spi.mosi), miso: chipPin(chipPins.spi.miso), sck: chipPin(chipPins.spi.sck), hertz: spi.hertz, count: spi.count, bytes: spi.bytes } } : {},
			...devices.length > 0 ? { devices: Object.fromEntries(devices.map(device => [device.name, device.report()])) } : {},
			...analog.size > 0 ? { analog: Object.fromEntries([...analog].map(([pin, of]) => [pin, { ...of.given !== undefined ? { volts: of.given } : of.read !== undefined ? { volts: Number(of.read.toPrecision(3)) } : {}, ...of.times > 0 && of.against !== undefined ? { against: of.against } : {}, times: of.times, ...of.reads !== undefined ? { reads: of.reads } : {}, ...of.note !== undefined ? { note: of.note } : {} }])) } : {},
			...watched.size > 0 ? { watched: Object.fromEntries([...watched].map(([name, of]) => [name, { changes: of.changes, at: of.at }])) } : {},
			...currents ? { currents: currents.report(ran) } : {},
			findings: findings.map(found => found.finding),
			notModelled: currents?.worked ? BASEHALF_BOARD_RUN_NOT_MODELLED_AT_REST : BASEHALF_BOARD_RUN_NOT_MODELLED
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
		send: (text, pin) => {
			// The port whose receiving pin it names, or the first.
			const port = pin === undefined ? 0 : chipPins?.serial?.findIndex(each => each.in === pin) ?? -1;
			const of = chipPins?.serial?.[port];
			if (!chip?.receive || !of || reported) {
				return false;
			}
			const bytes = [...text].map(letter => letter.charCodeAt(0) & 0xff);
			const sending = { at: seconds(Math.max(time, chip.cycles / clock)), text, pin: of.in, taken: 0 };
			sent.push(sending);
			arriving[port].push(...bytes.map(() => sending));
			chip.receive(bytes, port);
			return true;
		},
		lit: light => {
			current();
			return litNow.has(light);
		},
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
	const runner = startBaseHalfBoardRun(circuit, firmware, makeChip, request.analog ? { ...options, analog: request.analog } : options);
	const presses: { part: string; at: number; changed: boolean }[] = [];
	// The moments a button changes or text is sent, in order; the chip runs from one to the next. At one moment a button is let go before one is pressed, and text is sent last.
	const moments: { readonly at: number; readonly part?: string; readonly down?: boolean; readonly text?: string; readonly pin?: string }[] = [
		...request.presses.flatMap(press => [{ at: press.at, part: press.part, down: true }, { at: press.at + press.for, part: press.part, down: false }]),
		...(request.serial ?? []).map(send => ({ at: send.at, text: send.text, pin: send.pin }))
	].filter(moment => moment.at < request.for);
	const order = (moment: typeof moments[number]) => moment.text !== undefined ? 2 : Number(moment.down);
	// The sort keeps the order of the request for what is equal.
	moments.sort((a, b) => a.at - b.at || order(a) - order(b));
	for (const moment of moments) {
		runner.advance(moment.at);
		if (moment.text !== undefined) {
			runner.send(moment.text, moment.pin);
		} else if (moment.down) {
			presses.push({ part: moment.part!, at: moment.at, changed: runner.press(moment.part!) });
		} else {
			runner.release(moment.part!);
		}
	}
	runner.advance(request.for);
	const report = runner.report();
	return presses.length > 0 ? { ...report, presses } : report;
}
