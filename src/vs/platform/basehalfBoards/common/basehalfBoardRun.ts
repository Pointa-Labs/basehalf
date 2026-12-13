/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardActuators, IBaseHalfBoardActuatorMotion, IBaseHalfBoardActuatorNow, IBaseHalfBoardRunActuator, IBaseHalfBoardRunWorld, baseHalfBoardEncoderContacts } from './basehalfBoardActuators.js';
import { BaseHalfBoardI2cBus, IBaseHalfBoardI2cPart, IBaseHalfBoardI2cTransfer, baseHalfBoardI2cAddressText } from './basehalfBoardBus.js';
import { BaseHalfBoardSsd1306, IBaseHalfBoardDisplayNow, IBaseHalfBoardRunDisplay, baseHalfBoardDisplayPixels } from './basehalfBoardDisplay.js';
import { BASEHALF_BOARD_CHIP_FAR, BaseHalfBoardChipQuantity, IBaseHalfBoardRegisterMap, baseHalfBoardRegisterPins } from './basehalfBoardRegisterMap.js';
import { BaseHalfBoardQuantityAt, BaseHalfBoardRegisterPart, IBaseHalfBoardRunDevice } from './basehalfBoardRegisterParts.js';
import { IBaseHalfBoardBodyNow, IBaseHalfBoardRunHeat } from './basehalfBoardHeat.js';
import { BASEHALF_BOARD_CHIP_PINS, BASEHALF_BOARD_CHIP_SUPPLY, BASEHALF_BOARD_FLASH_LINES, BaseHalfBoardChipKind, BaseHalfBoardLevel, BaseHalfBoardPinState, BaseHalfBoardRunFindingKind, IBaseHalfBoardAddressPin, IBaseHalfBoardCircuit, IBaseHalfBoardCircuitPart, IBaseHalfBoardCircuitState, baseHalfBoardContact, baseHalfBoardCoreRegulator, baseHalfBoardLoneNode, baseHalfBoardSupplyPins, baseHalfBoardSupplyVolts, isBaseHalfBoardAddressPins, solveBaseHalfBoardCircuit } from './basehalfBoardCircuit.js';
import { BASEHALF_BOARD_CHIP_HERTZ, BaseHalfBoardCurrents, IBaseHalfBoardRunCurrents } from './basehalfBoardCurrents.js';
import type { IBaseHalfBoardCopperAt } from './basehalfBoardCopperCurrent.js';
import { BASEHALF_BOARD_LOGIC_UNKNOWN, BaseHalfBoardLogic, IBaseHalfBoardNetlist } from './basehalfBoardLogic.js';
import { baseHalfBoardBrownOut, baseHalfBoardStartUp } from './basehalfBoardBrownOut.js';
import { BASEHALF_BOARD_CHIP_RUN_VOLTS, BASEHALF_BOARD_RESET_SHARES, BaseHalfBoardPowerSpans, baseHalfBoardCouldHavePower, baseHalfBoardHasLevels, baseHalfBoardReaches, baseHalfBoardWherePowerStops } from './basehalfBoardPower.js';
import { BASEHALF_BOARD_AMBIENT, BASEHALF_BOARD_CHIP_FIGURES, BASEHALF_BOARD_USB_SINK_OHMS, baseHalfBoardInputLevels, baseHalfBoardUsbSinks } from './basehalfBoardRatings.js';
import { BASEHALF_BOARD_RUN_NOT_MODELLED_GIVEN, BaseHalfBoardGivenDriver, IBaseHalfBoardGiven, IBaseHalfBoardRunGiven } from './basehalfBoardGiven.js';
import { baseHalfBoardFiguresSaid, IBaseHalfBoardRunFigures } from './basehalfBoardFiguresSaid.js';
import { BaseHalfBoardSerialHost, IBaseHalfBoardLinesSend, IBaseHalfBoardRunStream, IBaseHalfBoardStreamNow } from './basehalfBoardSerialHost.js';
import { BaseHalfBoardSteady, IBaseHalfBoardSteadyCharges } from './basehalfBoardSteady.js';
import { BaseHalfBoardTrace } from './basehalfBoardTrace.js';
import { BASEHALF_BOARD_CHIP_DESCRIPTIONS } from './basehalfBoardChipBlocks.js';
import { BaseHalfBoardUsbRecord, BaseHalfBoardUsbHeard, IBaseHalfBoardRunUsbDevice } from './basehalfBoardUsb.js';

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
	/**
	 * A pin began to drive, stopped, or changed what it drives or how it
	 * reads. `pins` are the pins that changed where the chip knows them: an
	 * output that went from one level to the other, as a step driver's STEP
	 * does many thousand times a second; without them, anything may have.
	 */
	pinsChanged(pins?: readonly string[]): void;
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
	/**
	 * The chip's own SPI hardware, as the master, sends a byte at a speed in
	 * hertz, in an SPI mode (0 to 3, its clock's polarity times two and its
	 * phase, 0 where it is not said) and, where `lsb` says so, its lowest bit
	 * first (D207). Answers the byte that comes in.
	 */
	spi(out: number, hertz: number, mode?: number, lsb?: boolean): number;
	/**
	 * The chip measures a voltage against a reference in volts, against the
	 * voltage of its reference pin by that pin's name (`{ pin: "AREF" }`, D195),
	 * or against its supply when it gives none, in so many steps: the voltage
	 * of a pin, by the pin's name, or one inside the chip, in volts. Answers
	 * the reading: a whole number from 0 up to one less than the steps. With
	 * `sampling`, the chip's sample-and-hold took it as its timing says (D246).
	 */
	measure(of: string | number, reference: number | { readonly pin: string } | undefined, steps: number, sampling?: IBaseHalfBoardSampling): number;
	/**
	 * A byte that was sent to the chip's serial input has arrived. Its
	 * receiver took it, or was off and lost it. `port` is the serial port's
	 * place in the chip's list of its ports: the first where it is left out.
	 */
	received(byte: number, taken: boolean, port?: number): void;
	/**
	 * The chip reset itself, by its watchdog (D212): it stopped at that
	 * instruction, and the run starts it again from its reset at the same
	 * moment, keeping what such a reset keeps.
	 */
	restarted?(cause: BaseHalfBoardChipResetCause): void;
	/** Firmware wrote a register of a block the run does not run, with a bit that uses it, the first time (D212). */
	notRun?(block: string, register: string): void;
	/** The chip's time stood still, so that it cannot go on: the run stops there and says why (D212). */
	halted?(why: string): void;
	/** Asked by a chip that runs long, every so many of its cycles: whether the run goes on, which a run too slow for the machine does not (D212). */
	goOn?(): boolean;
	/** What the run's host heard of the chip's USB device (D212). */
	usb?(heard: BaseHalfBoardUsbHeard): void;
}

/**
 * How a chip's sample-and-hold had what a measurement reads (D246): `hold`, the
 * seconds from the measurement's start to the moment it holds; `seconds`, how
 * long it had it then, from the moment its multiplexer chose it, or from the
 * end of the conversion before where it was chosen before that; and `before`,
 * what it had in turn from the end of the conversion before, or from the
 * chip's start, up to that choice, each by a pin's name or a voltage inside
 * the chip, and for how long.
 */
export interface IBaseHalfBoardSampling {
	readonly hold: number;
	readonly seconds: number;
	readonly before?: readonly { readonly of: string | number; readonly seconds: number }[];
}

/** What started a chip from its reset (D212): its power, its RESET (an RP2040's RUN), or its watchdog. */
export type BaseHalfBoardChipResetCause = 'power' | 'pin' | 'watchdog' | 'brown-out';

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
	/** Stops a `run` that goes on, at once: the chip lost its power (D187). */
	stop?(): void;
	/**
	 * Ends a `run` that goes on at this cycle, or at its own end where that
	 * comes first: a moment of the run's own comes first, as a capacitor that
	 * carries a pin's net past what changes its reading (D204). Each call
	 * takes the place of the one before; Infinity ends it at its own end.
	 */
	stopAt?(cycle: number): void;
	/**
	 * For a chip whose firmware sets its own clock from its crystal, as an
	 * RP2040's through its PLLs (D208): the frequency of its system clock now,
	 * in hertz, at which its own current is drawn. A chip without it runs at
	 * its board's `clock`.
	 */
	readonly hertz?: number;
	/**
	 * For a chip that goes over the turns of a loop that changes nothing at
	 * once (D255): the cycles it has gone over so, which it ran no
	 * instruction of.
	 */
	readonly passed?: number;
}

/**
 * What a chip takes of its board beside its kind, its clock, and its
 * firmware (D208): for an RP2040, the flash on its QSPI pins, by its bytes
 * and whether it has power as the chip starts, or none where no flash is on
 * them; and whether a host answers its USB.
 */
export interface IBaseHalfBoardChipOptions {
	readonly flash?: { readonly bytes: number; readonly on: boolean };
	readonly usb?: boolean;
	/** What a new AVR chip's EEPROM holds, from the file its model's `eeprom` names; erased where none is (D212). */
	readonly eeprom?: Uint8Array;
	/** What started the chip from its reset, which says what it keeps of the chip before it: power unless given (D212). */
	readonly reset?: BaseHalfBoardChipResetCause;
	/**
	 * Runs every instruction, going over no loop at once (D255): what the
	 * tests hold the chip that goes over loops to, which does the same to the
	 * bit.
	 */
	readonly everyInstruction?: boolean;
}

/**
 * Makes the chip of a board, with its firmware loaded, to tell these events:
 * as after a power-up, from its reset. `after` is the chip it follows on the
 * board after a power-down, whose memory that keeps what is written, the
 * EEPROM, or an RP2040's flash, it keeps (D187, D208).
 */
export type BaseHalfBoardChipMaker = (kind: BaseHalfBoardChipKind, clock: number, firmware: Uint8Array, events: IBaseHalfBoardChipEvents, after?: IBaseHalfBoardChip, options?: IBaseHalfBoardChipOptions) => IBaseHalfBoardChip;

/** The events of a chip, heard only while `live` says so: a chip that lost its power, and goes on to the end of its `run`, tells nothing (D187). */
function baseHalfBoardHeard(live: () => boolean, events: IBaseHalfBoardChipEvents): IBaseHalfBoardChipEvents {
	return {
		pinsChanged: pins => live() && events.pinsChanged(pins),
		read: pins => live() && events.read(pins),
		serial: (pin, baud, byte) => live() && events.serial(pin, baud, byte),
		i2cStart: hertz => live() && events.i2cStart(hertz),
		i2cAddress: (address, read) => live() && events.i2cAddress(address, read),
		i2cWrite: byte => live() && events.i2cWrite(byte),
		i2cRead: acknowledged => live() ? events.i2cRead(acknowledged) : 0xff,
		i2cStop: () => live() && events.i2cStop(),
		spi: (out, hertz, mode, lsb) => live() ? events.spi(out, hertz, mode, lsb) : 0,
		measure: (of, reference, steps, sampling) => live() ? events.measure(of, reference, steps, sampling) : 0,
		received: (byte, taken, port) => live() && events.received(byte, taken, port),
		restarted: cause => live() && events.restarted?.(cause),
		notRun: (block, register) => live() && events.notRun?.(block, register),
		halted: why => live() && events.halted?.(why),
		goOn: () => !live() || events.goOn?.() !== false,
		usb: heard => live() && events.usb?.(heard)
	};
}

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
	/** The pictures of displays the request asks, each of a display at a moment (D207); `picture` hears each, by its place in the list, as it is taken. */
	readonly pictures?: readonly { readonly part: string; readonly at: number }[];
	readonly picture?: (index: number, shown: IBaseHalfBoardDisplayNow) => void;
	readonly presses: readonly IBaseHalfBoardPress[];
	/** What is sent to the chip's serial input, and when: texts at a time, and lines a line at a time after each answer (D190). */
	readonly serial?: readonly (IBaseHalfBoardSend | IBaseHalfBoardLinesSend)[];
	/** The voltage given to each pin the chip measures, by the pin as `PART.PIN`. */
	readonly analog?: ReadonlyMap<string, number>;
	/**
	 * What the request's `sense` gives the parts of the board over the run
	 * (D210): an analog sensor, a potentiometer, an encoder, each taken at its
	 * own times, and a sensor chip's quantities for the report, which the chip
	 * reads through the runner's own `sense` of it.
	 */
	readonly given?: readonly IBaseHalfBoardGiven[];
}

/**
 * The longest run of a command, in seconds of the chip's time: ten minutes,
 * in which a hot end and a bed come to their temperatures and a small print
 * is made (docs/specs/world-running.md, "Limits", D185).
 */
export const BASEHALF_BOARD_RUN_LONGEST = 600;
/** The characters of a serial line that the report of a command keeps, the newest: a line that sent more says how many it sent. */
export const BASEHALF_BOARD_RUN_SERIAL_REPORT_MOST = 100_000;
/** The most entries a list of the report has; beyond it the report gives the count. */
export const BASEHALF_BOARD_RUN_LIST_MOST = 200;
/** A light or a net that changes more often than this in a second is given by its frequency. */
const FAST = 50;
/** The most edges of the board's clocks a run of the command takes ("Logic of one's own"). */
export const BASEHALF_BOARD_RUN_EDGES_MOST = 20_000_000;
/** After how many rounds of the logic and the circuit changing each other a moment is said not to settle. */
const ROUNDS = 100;
/** The characters of a line that a port sends which are kept to tell an answer by its beginning (D190). */
const LINE_MOST = 4096;
/** How many states of the levels of a circuit a run keeps; one beyond them is worked out each time it is reached (D192). */
const LEVELS_KEPT = 10_000;
/** How far ahead of a moment the run seeks a capacitor's crossing, in seconds: beyond the longest run (D204). */
const CROSSING_HORIZON = 1000;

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
	/** The SPI mode its hardware last sent in, and `lsb` where it sent the lowest bit first (D207). */
	readonly mode: number;
	readonly order?: 'lsb';
	readonly count: number;
	readonly bytes: readonly { readonly at: number; readonly out: number; readonly in: number }[];
}

/** A pin the chip measures: what it was given, and what the chip read of it. */
export interface IBaseHalfBoardRunAnalog {
	/**
	 * The voltage the request gave it, or else the circuit's voltage it was last read at, where the currents are worked out: on a
	 * chip with a sample-and-hold, what that held then (D246).
	 */
	readonly volts?: number;
	/** The reference it was last read against, in volts. */
	readonly against?: number;
	/** How many times it was measured, and what it last read. */
	readonly times: number;
	readonly reads?: number;
	/** That it read 0 for want of a voltage, and how one is given; or the most its sample-and-hold held from its net, and why (D246). */
	readonly note?: string;
}

/** What a logic part is and did: its gates and registers, and the edges of clocks its registers took. */
export interface IBaseHalfBoardRunLogic {
	readonly gates: number;
	readonly registers: number;
	readonly edges: number;
	/** The spans in which it had power, where it did not have it for the whole run (D187). */
	readonly powered?: readonly (readonly [number, number])[];
}

export interface IBaseHalfBoardRunReport {
	readonly ok: boolean;
	/** How long the board ran, in seconds of its own time: 0 for a board whose microcontroller nothing could give power (D187). */
	readonly ran: number;
	/** The microcontroller, for a board that has one. */
	/**
	 * The microcontroller: its part, its kind, its clock, the spans it had power and its reset held it where those were not
	 * the whole run, and those its brown-out detector held it (D245); and for an RP2040 (D208), `hertz`, the system clock its
	 * firmware ran it at last, and a note where no host answered its USB.
	 */
	readonly chip?: {
		readonly part: string; readonly is: BaseHalfBoardChipKind; readonly clock: number; readonly hertz?: number; readonly note?: string; readonly powered?: readonly (readonly [number, number])[]; readonly reset?: readonly (readonly [number, number])[]; readonly brownOut?: readonly (readonly [number, number])[];
		/** Each reset the chip made of itself, by its watchdog, with its time (D212). */
		readonly resets?: readonly { readonly at: number; readonly cause: BaseHalfBoardChipResetCause }[];
		/** Each block the run does not run that firmware used, at the first write that did, with the register and what is not run (D212). */
		readonly notRun?: readonly { readonly block: string; readonly at: number; readonly register: string; readonly says: string }[];
	};
	/** The logic parts by their names, for a board that has some. */
	readonly logic?: Readonly<Record<string, IBaseHalfBoardRunLogic>>;
	/** What was watched, by its name as the request gave it. */
	readonly watched?: Readonly<Record<string, IBaseHalfBoardRunWatched>>;
	/** Each press of the request, and whether a net changed its level at the moment of it: a press that changes nothing joins nothing new. */
	readonly presses?: readonly { readonly part: string; readonly at: number; readonly changed: boolean }[];
	/** What each serial line sent, by the pin it leaves on: all of it, or the newest of it and how many characters it `sent`, for a run that keeps only so much. */
	readonly serial: readonly { readonly pin: string; readonly baud: number; readonly text: string; readonly sent?: number }[];
	/** Each text that was sent to the chip's serial input, with how many of its bytes the receiver took. */
	readonly serialIn?: readonly { readonly pin: string; readonly at: number; readonly text: string; readonly taken: number }[];
	/** The lines sent a line at a time, each after the board's answer to the one before, for each port that was sent some (D190). */
	readonly streamed?: readonly IBaseHalfBoardRunStream[];
	readonly lights: Readonly<Record<string, IBaseHalfBoardRunLight>>;
	readonly nets: Readonly<Record<string, IBaseHalfBoardRunNet>>;
	/** What the chip's own bus hardware sent, once it sent something. */
	readonly i2c?: IBaseHalfBoardRunI2c;
	readonly spi?: IBaseHalfBoardRunSpi;
	/** The parts of registers on the buses by their names, for a board that has some (D207). */
	readonly devices?: Readonly<Record<string, IBaseHalfBoardRunDevice>>;
	/** The displays by their names, for a board that has some (D207). */
	readonly displays?: Readonly<Record<string, IBaseHalfBoardRunDisplay>>;
	/** The pins that were given a voltage or were measured, each as `PART.PIN`. */
	readonly analog?: Readonly<Record<string, IBaseHalfBoardRunAnalog>>;
	/** The currents of the run, for a board with a supply. */
	readonly currents?: IBaseHalfBoardRunCurrents;
	/** The actuators by their parts' names, for a board that has some (docs/specs/world-running.md, "In a board's report"). */
	readonly actuators?: Readonly<Record<string, IBaseHalfBoardRunActuator>>;
	/** The bodies and the heaters, for a board with bodies (docs/specs/world-running.md, "In a board's report: heat"). */
	readonly heat?: IBaseHalfBoardRunHeat;
	/** The figures each part was run with that are no part's own, and the ratings it is held to none of, by the part's name (D196). */
	readonly figures?: Readonly<Record<string, IBaseHalfBoardRunFigures>>;
	/** The devices the run's host met on the chip's USB, in order, with their descriptors and their HID reports decoded (D212). */
	readonly usb?: readonly IBaseHalfBoardRunUsbDevice[];
	/** What the request gave the parts over the run, which the run does not work out (D210). */
	readonly given?: IBaseHalfBoardRunGiven;
	readonly findings: readonly IBaseHalfBoardRunFinding[];
	readonly notModelled: string;
}

/**
 * What a world sets of an input part of a board (docs/specs/world-running.md,
 * "Senses"): a button closed or open, where a potentiometer's wiper stands,
 * how many cycles an encoder has made, and what an output of an analog sensor
 * reads, in its unit (D195).
 */
export type BaseHalfBoardSensed =
	| { readonly is: 'closed'; readonly closed: boolean }
	| { readonly is: 'wiper'; readonly wiper: number }
	| { readonly is: 'cycles'; readonly cycles: number }
	| { readonly is: 'reads'; readonly output: string; readonly reads: number }
	/** What a sensor chip on a bus senses of a quantity, a value for each axis of its outputs in their order (D207). */
	| { readonly is: 'quantity'; readonly quantity: BaseHalfBoardChipQuantity; readonly values: readonly number[] };

/** The steps in a second, by which the end of a step is worked out from its count without adding up a millisecond's error. */
const STEPS_A_SECOND = 1000;
/** The steps of a run in which what follows time is followed when nothing else changes, in seconds: a millisecond (docs/specs/world-running.md, "The run"). */
export const BASEHALF_BOARD_RUN_STEP = 1 / STEPS_A_SECOND;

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
	/**
	 * The temperature of the air around the board, in degrees Celsius, at
	 * which the heat a regulator takes is rated: 25 unless given. An
	 * expression of the time gives the air of each moment (D210), which the
	 * bodies of the board follow and its thermistors and sensor chips read;
	 * the heat a regulator and a MOSFET take is rated with its air at 0.
	 */
	readonly ambient?: number | ((at: number) => number);
	/**
	 * The world the board runs in (docs/specs/world-running.md, "The run"),
	 * which hears each move of an actuator and answers how far it goes. A
	 * board that runs alone has none, and its actuators are free.
	 */
	readonly world?: IBaseHalfBoardRunWorld;
	/** The time between two samples of a body's temperature, in seconds: a whole number of milliseconds, 0.1 unless given. */
	readonly every?: number;
	/**
	 * The copper of the board's nets at their pins, by which the run holds the
	 * copper of each net to the current it finds through it (docs/specs/
	 * board-running.md, "The copper of a net and its current", D191): nothing
	 * holds no copper.
	 */
	readonly copper?: IBaseHalfBoardCopperAt;
	/**
	 * What the request gives each sensor chip to sense over the run, by the
	 * part's name: a value for each axis of a quantity at a time, or nothing
	 * where it gives none (docs/specs/board-running.md, "The command for
	 * agents", D207). A world sets its sensor chips by `sense` instead.
	 */
	readonly sense?: ReadonlyMap<string, BaseHalfBoardQuantityAt>;
	/** What the microcontroller's EEPROM holds when the board is made, from the file its model's `eeprom` names (D212). */
	readonly eeprom?: Uint8Array;
	/**
	 * The machine's time in milliseconds, by which a run too slow for the
	 * machine stops (D212): the command gives it, and the board view, which
	 * runs in real time and says how far behind it is, does not.
	 */
	readonly machine?: () => number;
	/** The date and time each part that keeps time holds at the run's start, by the part's name, in place of its model's (D213). */
	readonly times?: ReadonlyMap<string, string>;
}

/**
 * A run that has taken more than this many seconds of the machine's time for
 * each second of the board's stops, once it has taken the seconds after it
 * (D212): a board runs at a third of real time at the slowest the engine's
 * chips ask, and one that takes a minute for each second spins.
 */
export const BASEHALF_BOARD_RUN_SLOWEST = { ratio: 60, after: 20 } as const;

/** What a watched net or signal did: how many times it changed, and the first of its changes, each with its time in seconds. */
export interface IBaseHalfBoardRunWatched {
	readonly changes: number;
	/** How many entries `at` kept, where it could not keep them all (D187). */
	readonly kept?: number;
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
	/**
	 * Whether the microcontroller has power now (D187): one that has none does
	 * not run, and starts from its reset when its power comes. A board whose
	 * microcontroller nothing could give power does not run at all: advancing
	 * and pressing do nothing. A board without one runs.
	 */
	readonly powered: boolean;
	/**
	 * Whether the board runs at all (D187): not where nothing of the board
	 * could ever give its microcontroller power, as a chip whose supply pin is
	 * in no net, which the findings say from the start. One whose
	 * microcontroller has no power at the start but could, as behind a key or
	 * a regulator's enable, runs: its chip starts when its power comes. A
	 * board without one runs.
	 */
	readonly runs: boolean;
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
	/**
	 * Sends lines a line at a time from now on, at the port whose receiving
	 * pin `pin` names, or at the first (docs/specs/board-running.md, "A line
	 * at a time, as a host sends", D190): the first now, and each after it
	 * when the board's answer to the one before comes. Lines that go to the
	 * port already are stopped. Answers whether the chip has such a port.
	 */
	stream(lines: Omit<IBaseHalfBoardLinesSend, 'at' | 'pin'>, pin?: string): boolean;
	/** No more of the lines that go to a port is sent, as a person stops the sending. */
	stopStream(pin?: string): void;
	/** Where the lines sent a line at a time stand now, by the port's receiving pin as `U1.PE0`, in the order they began. */
	readonly streams: readonly (IBaseHalfBoardStreamNow & { readonly pin: string })[];
	/** Whether a light is on now: while it carries 1 mA or more where the currents are worked out, and by its levels where they are not. */
	lit(light: string): boolean;
	/** How long a light was on from the start up to `time`, in seconds: the share of a span it was on is the difference over the span. */
	litFor(light: string): number;
	/** How many times a light came on from the start up to now. */
	litTimes(light: string): number;
	/** The level of a net now. */
	level(net: string): BaseHalfBoardLevel;
	/** The voltage of a net now, where the currents of the state the run is in are worked out and a source reaches the net (D194). */
	volts(net: string): number | undefined;
	/**
	 * How long a net was high so far, in seconds, and how often it rose, by
	 * every change of its level the run worked out: of a pin of the chip, of
	 * a clock, and of what follows them. Nothing for a net the run has not
	 * worked out yet (D194).
	 */
	highFor(net: string): { readonly time: number; readonly rises: number } | undefined;
	/**
	 * What each part that carries carried since this was first asked, in
	 * ampere-seconds with its sign, and the time of the run whose currents
	 * were worked out: the size of the difference of two over their time is
	 * each part's mean current between them, as a meter in its way reads it.
	 * Nothing where the currents are not worked out (D194, D248).
	 */
	carried(): { readonly time: number; readonly charge: ReadonlyMap<string, number> } | undefined;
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
	/** The actuators of the board, by their parts' names, in the order of the file: its motors, steppers, and servos. */
	readonly actuators: readonly string[];
	/**
	 * What an actuator does now, with the current a motor carries from its pin
	 * 1 to its pin 2 where the currents are worked out: its winding's, and the
	 * current at rest that its winding goes toward in the state the run is in
	 * (D187).
	 */
	actuator(part: string): (IBaseHalfBoardActuatorNow & { readonly amps?: number; readonly rest?: number }) | undefined;
	/** The displays of the board, by their parts' names, in the order of the file (D207). */
	readonly displays: readonly string[];
	/** What a display's panel shows now, or nothing for a part that is no display. */
	display(part: string): IBaseHalfBoardDisplayNow | undefined;
	/** The bodies of the board, by their names, in the order of the file (docs/specs/world-running.md, "Heat"). */
	readonly bodies: readonly string[];
	/** What a body is now: its temperature, as it was last followed, and the power its heaters gave it then. */
	body(name: string): IBaseHalfBoardBodyNow | undefined;
	/**
	 * Sets an input part from the world it runs in (docs/specs/world-running.md,
	 * "Senses"), at a time in seconds: at once where the time is now or past,
	 * or while the board itself runs, and at that time where it is to come. A
	 * part that the sense is not for is not set.
	 */
	sense(part: string, value: BaseHalfBoardSensed, at: number): void;
	/**
	 * In a world (docs/specs/world-physics.md, "The run"): what a motor's
	 * winding carried since this was last asked, in ampere-seconds, which the
	 * world's physics turns into its torque.
	 */
	charge(part: string): number;
	/**
	 * In a world: what the actuators do as the world's physics has them at a
	 * moment, by their parts; a motor's speed is what its turning puts against
	 * the circuit from then on, as `sense` sets what a part reads.
	 */
	move(motions: ReadonlyMap<string, IBaseHalfBoardActuatorMotion>, at: number): void;
	/** In a world: full steps a stepper lost, by its load or what holds it. */
	lose(part: string, fullSteps: number): void;
	/** Whether a stepper is enabled and has power now, so that it holds its rotor. */
	holds(part: string): boolean;
	/** Where a servo is told to go now, in degrees of its travel, while it has its supply. */
	told(part: string): number | undefined;
	/** Ends the run where it is, and says what the board did. A runner that has reported runs no further. */
	report(): IBaseHalfBoardRunReport;
}

export const BASEHALF_BOARD_RUN_NOT_MODELLED = 'Voltages and currents, the timing of parts other than the microcontroller, and whether the copper joins the nets.';
/** What a run whose currents are worked out does not model: what a solve at rest leaves out. */
export const BASEHALF_BOARD_RUN_NOT_MODELLED_AT_REST = 'What changes within a state beside the charges of capacitors, the currents of windings, and the pieces of lights, diodes, and regulators they carry, signals that alternate, a regulator\'s own limit of its current, the figures of parts away from 25 \u00b0C, the timing of parts other than the microcontroller, and whether the copper joins the nets.';
/** What a run of a board with bodies does not model of their heat, after what it says of the rest (docs/specs/world-running.md, "In a board's report: heat"). */
export const BASEHALF_BOARD_RUN_NOT_MODELLED_HEAT = 'A body has one temperature through all of it, which its thermistors read at once, and it gives its heat to the air alone.';
/** The time between two samples of a body's temperature in a report, in seconds, unless a request gives another. */
export const BASEHALF_BOARD_RUN_EVERY = 0.1;
/** The samples of a body in a report, at most, the first with them, where the request gives no `every`: a longer run takes them further apart. */
export const BASEHALF_BOARD_RUN_SAMPLES_MOST = 201;
/** The samples a request's `every` may ask, at most, the first with them: an `every` that asks more is refused (D195). */
export const BASEHALF_BOARD_RUN_SAMPLES_ASKED_MOST = 2001;

/** The least `every` that a run of a time may ask, in whole milliseconds, so that it has no more samples than a request may ask (D195). */
export function baseHalfBoardRunLeastEvery(time: number): number {
	return Math.ceil(time / (BASEHALF_BOARD_RUN_SAMPLES_ASKED_MOST - 1) * 1000 - 1e-9) / 1000;
}

/** The time between two samples of a run: the request's `every` as it asks, and otherwise 0.1 s, further apart for a run that would take more than 201 (D195). */
export function baseHalfBoardRunEvery(time: number, every: number | undefined): number {
	return every ?? Math.max(BASEHALF_BOARD_RUN_EVERY, Math.ceil(time / (BASEHALF_BOARD_RUN_SAMPLES_MOST - 1) * STEPS_A_SECOND_OF_RUN) / STEPS_A_SECOND_OF_RUN);
}
const STEPS_A_SECOND_OF_RUN = 1000;

/** Whether two sets hold the same names. */
function sameSet(one: ReadonlySet<string>, other: ReadonlySet<string>): boolean {
	return one.size === other.size && [...one].every(name => other.has(name));
}

/** A time in seconds as a report writes it: to a millionth. */
function seconds(value: number): number {
	return Math.round(value * 1e6) / 1e6;
}

/** How often something happens in a second, with four figures. */
function hertz(value: number): number {
	return Number(value.toPrecision(4));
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
	/** When it last got its power, from which its edges are counted; the spans it had power; and whether nothing could give it any (D187). */
	since: number;
	readonly power: BaseHalfBoardPowerSpans;
	readonly never: boolean;
}

/** A logic part of the board while it runs. */
interface IRunningLogic {
	readonly part: IBaseHalfBoardCircuitPart;
	/** Its netlist, from which it begins again at each power-up, and the logic that runs it now (D187). */
	readonly netlist: IBaseHalfBoardNetlist;
	logic: BaseHalfBoardLogic;
	/** Its inputs and outputs that the part names as pins, each with the node of its pin. */
	readonly inputs: readonly { readonly pin: string; readonly node: string }[];
	readonly outputs: readonly { readonly pin: string; readonly node: string }[];
	/** What its outputs do, as the circuit takes it. */
	readonly does: Map<string, BaseHalfBoardPinState>;
	/** Whether it stopped because it did not settle. */
	stopped: boolean;
	/** Since when each output that is not known has not been, in seconds. */
	readonly unknownSince: Map<string, number>;
	/** The spans it had power, and whether nothing could give it any (D187). */
	readonly power: BaseHalfBoardPowerSpans;
	readonly never: boolean;
}

/** A part that holds a reset line low for a time from the start, and high after, while it runs. */
interface IRunningReset {
	readonly part: IBaseHalfBoardCircuitPart;
	/** How long it holds its line low from when it gets its power, and until when it does now. */
	readonly seconds: number;
	until: number;
	released: boolean;
	/** The spans it had power, and whether nothing could give it any (D187). */
	readonly power: BaseHalfBoardPowerSpans;
	readonly never: boolean;
}

/** Ohms in words: `330 ohms`, `5.1 kilohms`, `1 megohms`. */
function ohmsText(ohms: number): string {
	const three = (value: number) => Number(value.toPrecision(3));
	return ohms >= 1e6 ? `${three(ohms / 1e6)} megohms` : ohms >= 1e3 ? `${three(ohms / 1e3)} kilohms` : `${three(ohms)} ohms`;
}

/** A list of names in words: "R3", "R3 and R5", "R3, R5, and R6". */
/**
 * Why a part reads no level at a pin whose net others hold (D234): what holds
 * it does so over a ground that nothing joins to the part's. Nothing where
 * that is not why.
 */
function overAnother(state: IBaseHalfBoardCircuitState, part: IBaseHalfBoardCircuitPart, pin: string): string | undefined {
	const who = state.apart(part, pin);
	return who.length === 0 ? undefined
		: `${listed(who)} ${who.length === 1 ? 'holds' : 'hold'} its net over a ground that nothing joins to the ${part.model.is === 'mosfet' ? 'source' : 'GND'} of "${part.name}": no current comes back between the two, so "${part.name}" reads no level there. Join the grounds.`;
}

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

/** A part on a bus while a board runs (D207): a part of registers or a display, with what holds it to its bus and its power. */
interface IBusPart {
	readonly part: IBaseHalfBoardCircuitPart;
	readonly bus: 'i2c' | 'spi';
	readonly registers: BaseHalfBoardRegisterPart | undefined;
	readonly display: BaseHalfBoardSsd1306 | undefined;
	/** Why it is never addressed, where that is no fault of the board. */
	readonly note: string | undefined;
	readonly power: BaseHalfBoardPowerSpans;
	/** Whether nothing of the board could give it power, and whether its lines are the chip's. */
	never: boolean;
	onBus: boolean;
	powered: boolean;
	/** Where it runs from (D213): nothing, its supply, or its battery. */
	from: 'none' | 'supply' | 'battery';
	/** What the pins it drives do now, as one text, by which a change is told (D213). */
	drives: string;
	/** On SPI: whether a transfer to it goes on. */
	selected: boolean;
	/** A display held in its reset by its RES. */
	held: boolean;
}

/** The address of a part on the I2C bus that no pin sets. */
function fixedAddress(entry: IBusPart): number | undefined {
	const model = entry.part.model;
	return model.is === 'i2c' && typeof model.address === 'number' ? model.address : model.is === 'ssd1306' && model.bus === 'i2c' ? model.address : undefined;
}

/** A speed of a bus's clock as words say it. */
function hertzText(hertz: number): string {
	return hertz >= 1e6 ? `${Number((hertz / 1e6).toPrecision(4))} MHz` : `${Number((hertz / 1e3).toPrecision(4))} kHz`;
}

/** A byte with its bits turned about, as a part takes one sent lowest bit first (D207). */
function turnedAbout(byte: number): number {
	let out = 0;
	for (let bit = 0; bit < 8; bit++) {
		out |= ((byte >> bit) & 1) << (7 - bit);
	}
	return out;
}

/**
 * Starts a run of a board. The circuit has one microcontroller at most, of
 * which `firmware` is the program, and any number of clocks and of logic
 * parts, each of which has its netlist in the options. A circuit whose chip
 * has no power is not run: its runner says so, and reports that.
 */
export function startBaseHalfBoardRun(board: IBaseHalfBoardCircuit, firmware: Uint8Array | undefined, makeChip: BaseHalfBoardChipMaker, options: IBaseHalfBoardRunnerOptions = {}): IBaseHalfBoardRunner {
	// The air around the board at a moment: a number, or what an expression of the time gives then (D210).
	const ambient = options.ambient ?? BASEHALF_BOARD_AMBIENT;
	const air = typeof ambient === 'function' ? ambient : () => ambient;
	const findings: { readonly finding: IBaseHalfBoardRunFinding; readonly pins: readonly string[] }[] = [];
	/**
	 * The findings of a state while it is not known whether it lasts: a state
	 * that a change of power at the same moment ends lasted no time, as the
	 * chip on a supply that just went, and what it would have found is not
	 * found (D187).
	 */
	let deferred: { readonly finding: IFound; readonly pins: readonly string[]; readonly lasted: boolean }[] | undefined;
	// A finding that is so before the run begins is so from its start, at 0 (D175). One of a state the run was in for a time
	// up to this moment is kept whatever happens at it.
	const found = (finding: IFound, pins: readonly string[], lasted = false) => {
		if (deferred) {
			deferred.push({ finding, pins, lasted });
			return;
		}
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
	// A button that is closed at rest is closed before anything presses it (D187).
	const closedAtRest = new Set(circuit.parts.filter(part => part.model.is === 'button' && part.model.normally === 'closed').map(part => part.name));
	let state: IBaseHalfBoardCircuitState = solveBaseHalfBoardCircuit(circuit, new Map(), closedAtRest);
	// A regulator's enable that no level reaches is on or off by chance: the run takes it as off. Whether one does is the
	// board's to say, as it is drawn with every supply giving: an enable on the VBUS of a receptacle that gives nothing is not open.
	const drawn = circuit === board ? state : solveBaseHalfBoardCircuit(board, new Map(), closedAtRest);
	for (const part of circuit.parts) {
		// An enable on its own input's net follows its input, and one of a regulator whose input has no level is of a part
		// without power, whose input is no input that floats (D195).
		if (part.model.is === 'regulator' && part.model.enable !== undefined && drawn.level(nodeOf(part, part.model.enable)) === 'none'
			&& nodeOf(part, part.model.enable) !== nodeOf(part, 'VIN') && drawn.level(nodeOf(part, 'VIN')) !== 'none') {
			const where = `${part.name}.${part.model.enable}`;
			found({ kind: 'floating', where, message: `${where}, the enable of the regulator "${part.name}", is ${said(nodeOf(part, part.model.enable))}, which nothing holds to a level: a real regulator whose enable is left open is off where it holds the enable low inside, as the AP2112 does through 3 megohms, and may be on or off where it does not; the run takes it as off, so it gives nothing. Tie it to ${part.name}.VIN to keep it on, or hold it with a resistor and drive it from a pin.` }, [where]);
		}
	}
	// A part that needs power runs only while it has it (docs/specs/board-running.md, "Power over time", D187). One that nothing
	// of the board could ever give power is `no power` before the run, as before; one that something could, as a key or a
	// regulator's enable, is the run's to see, and is `no power` at its end only where its power never came.
	const couldHavePower = baseHalfBoardCouldHavePower(circuit);
	/**
	 * Where the way from the supply to a part's supply pin, or back from its ground to the supply's, stops by the circuit as it
	 * is now: by its voltages where the currents of the state are worked out, and by its levels otherwise (D195, D211).
	 */
	const wayStops = (part: IBaseHalfBoardCircuitPart, pin: string): string | undefined => {
		const solvedNow = currents?.worked === true && currents.worksNow;
		const low = (node: string) => state.level(node) === 'low';
		const look = solvedNow ? { volts: (node: string) => currents!.volts(node), low } : { high: (node: string) => state.level(node) === 'high', low };
		return baseHalfBoardWherePowerStops(circuit, part, look, name => pressed.has(name), pin);
	};
	const noPower = (part: IBaseHalfBoardCircuitPart, what: string, ever = false): void => {
		// A part's supply pins, an RP2040's three (D208), each a high, and its ground a low.
		for (const [pin, wanted] of [...baseHalfBoardSupplyPins(part).map(each => [each, 'high'] as const), ['GND', 'low'] as const]) {
			if (state.level(nodeOf(part, pin)) !== wanted) {
				const where = `${part.name}.${pin}`;
				// Where the way from the supply stops, by the levels at the start (D195).
				const stops = !ever ? baseHalfBoardWherePowerStops(circuit, part, { high: node => state.level(node) === 'high', low: node => state.level(node) === 'low' }, name => closedAtRest.has(name), pin) : undefined;
				// An RP2040's core is fed by its own regulator only through the board, which joins VREG_VOUT to DVDD (D208).
				const core = pin === 'DVDD' && part.model.is === 'chip' && part.model.chip === 'rp2040' && nodeOf(part, 'DVDD') !== nodeOf(part, 'VREG_VOUT')
					? ` ${where} is not on the net of ${part.name}.VREG_VOUT, where the chip's core regulator, ${baseHalfBoardCoreRegulator(part.name)}, gives 1.1 V: join them, as the RP2040's data sheet's single supply does, or give DVDD a supply of 1.1 V of its own.`
					: '';
				// At the end of the run, where the way stops as the run ends (D211).
				const ended = ever ? wayStops(part, pin) : undefined;
				const message = ever
					? `${where} does not reach a ${wanted} level at any moment of the run, so ${what} had no power and never ran: ${ended ? `the way ${wanted === 'low' ? 'back to the supply\'s ground' : 'from the supply'} stops at ${ended}.` : 'what could give it power, a switch or a regulator\'s enable, never did.'}${core}`
					: `${where} does not reach a ${wanted} level, so ${what} has no power and does not run.${stops ? ` The way from the supply stops at ${stops}.` : ''}${core}`;
				found({ kind: 'no power', where, message }, [where]);
			}
		}
	};
	/** Whether a part had no power at the start and nothing could give it any: it is so for the whole run, and found now. */
	const powerless = (part: IBaseHalfBoardCircuitPart, what: string): boolean => {
		if (baseHalfBoardHasLevels(state, part) || couldHavePower(part)) {
			return false;
		}
		noPower(part, what);
		return true;
	};
	// A board whose microcontroller nothing could ever give power is not run, as before: its report is of no time.
	const neverPowered = chipPart !== undefined && powerless(chipPart, 'the microcontroller');
	// An RP2040 runs what the flash on its QSPI pins holds: the part with the model "flash" whose six lines are on the nets of
	// the chip's (docs/specs/board-running.md, "Its flash", D208). Where none is, its boot ROM finds no program.
	const rp2040 = chipPart?.model.is === 'chip' && chipPart.model.chip === 'rp2040' ? chipPart : undefined;
	const flashPart = rp2040 ? circuit.parts.find(part => part.model.is === 'flash' && BASEHALF_BOARD_FLASH_LINES.every(([chipLine, flashLine]) => nodeOf(part, flashLine) === nodeOf(rp2040, chipLine))) : undefined;
	const noFlash = (why: string, at?: number) => {
		const where = `${rp2040!.name}.QSPI_CSn`;
		found({ kind: 'no flash', where, ...at !== undefined ? { at: seconds(at) } : {}, message: `${rp2040!.name} starts from the flash on its QSPI pins, and ${why}: its boot ROM finds no program, so the firmware does not run and the chip waits as a USB drive. Give the flash its model, as { "is": "flash", "bytes": 2097152 }, join its CS, CLK, IO0, IO1, IO2, and IO3 to ${rp2040!.name}'s QSPI_CSn, QSPI_SCLK, QSPI_SD0, QSPI_SD1, QSPI_SD2, and QSPI_SD3, and give it power.` }, [where]);
	};
	// A firmware larger than the flash is refused before anything runs, as the chip's boot ROM refuses a UF2 file that does not fit.
	if (rp2040 && flashPart?.model.is === 'flash' && firmware && firmware.length > flashPart.model.bytes) {
		throw new Error(`The firmware is ${firmware.length} bytes, more than the ${flashPart.model.bytes} that ${flashPart.name}, the flash on ${rp2040.name}'s QSPI pins, holds: give the flash its "bytes" as its data sheet does, or build the firmware for the flash there is.`);
	}
	if (rp2040 && !flashPart && !neverPowered) {
		const flashes = circuit.parts.filter(part => part.model.is === 'flash');
		noFlash(flashes.length === 0 ? 'no part of the board has the model "flash"' : `no flash is on them: ${flashes.map(flash => BASEHALF_BOARD_FLASH_LINES.filter(([chipLine, flashLine]) => nodeOf(flash, flashLine) !== nodeOf(rp2040, chipLine))
			.map(([chipLine, flashLine]) => `${flash.name}.${flashLine} is ${said(nodeOf(flash, flashLine))}, and ${rp2040.name}.${chipLine} ${said(nodeOf(rp2040, chipLine))}`).join('; ')).join('; ')}`);
	}
	/** Whether a host answers its USB: its USB_DP and USB_DM are both on nets, which lead to the host's cable (D208). */
	const usbWired = rp2040 !== undefined && ['USB_DP', 'USB_DM'].every(pin => rp2040.nodes.has(pin) && !nodeOf(rp2040, pin).startsWith('~'));
	/** Whether a host answered its USB at a power-up of the chip, which the report says where none did. */
	let usbAnswered = false;

	// What the pins of the clocks and of the logic do, by their parts, as the circuit takes it: a part without power drives nothing.
	const others = new Map<string, Map<string, BaseHalfBoardPinState>>();
	const logics: IRunningLogic[] = [];
	const clocks: IRunningClock[] = [];
	const resets: IRunningReset[] = [];
	if (!neverPowered) {
		for (const part of circuit.parts) {
			const netlist = part.model.is === 'logic' ? options.netlists?.get(part.name) : undefined;
			if (part.model.is !== 'logic' || !netlist) {
				continue;
			}
			const logic = new BaseHalfBoardLogic(netlist);
			const named = (ports: readonly string[]) => ports.filter(port => part.nodes.has(port)).map(pin => ({ pin, node: nodeOf(part, pin) }));
			const does = new Map<string, BaseHalfBoardPinState>();
			const outputs = named(logic.outputs);
			logics.push({ part, netlist, logic, inputs: named(logic.inputs), outputs, does, stopped: false, unknownSince: new Map(outputs.map(output => [output.pin, 0])), power: new BaseHalfBoardPowerSpans(), never: powerless(part, 'the logic') });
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
			if (part.model.is === 'clock') {
				const out = nodeOf(part, 'OUT');
				const alone = circuit.parts.filter(other => other.model.is === 'clock' && nodeOf(other, 'OUT') === out).length === 1;
				clocks.push({ part, half: 1 / (2 * part.model.hertz), edges: 0, high: false, quiet: alone && !loud.has(out), since: 0, power: new BaseHalfBoardPowerSpans(), never: powerless(part, 'the clock') });
			}
			if (part.model.is === 'reset') {
				resets.push({ part, seconds: part.model.seconds, until: part.model.seconds, released: false, power: new BaseHalfBoardPowerSpans(), never: powerless(part, 'the reset') });
			}
		}
	}

	// The currents of the board at rest in each state, where it has a supply and the circuit has the figures of its parts.
	const currents = circuit.electrical && circuit.parts.some(part => part.model.is === 'supply')
		? new BaseHalfBoardCurrents(circuit, circuit.electrical, { chip: chipPart, quiet: new Set(clocks.filter(each => each.quiet).map(each => each.part.name)), ambient: air(0), copper: options.copper })
		: undefined;
	// The actuators, which a world the board runs in hears and holds (docs/specs/world-running.md). A board without one has
	// nothing of them: it runs as before.
	const actuators = new BaseHalfBoardActuators(circuit, options.world, currents?.worked === true, (kind, where, at, message, pins) => found({ kind, where, at: seconds(at), message }, pins), air);
	// The stretches in which each actuator moved at a steady speed, with what was carried then (D187).
	const steady = actuators.names.length > 0 ? new BaseHalfBoardSteady(currents?.supplyNames ?? []) : undefined;
	const steppers = circuit.parts.filter(part => part.model.is === 'stepper').map(part => part.name);
	/** The actuators whose motion is followed in time, the motors and the servos, sampled where it is followed. */
	const followedActuators = actuators.names.filter(part => !steppers.includes(part));
	/** Where each actuator was when it was last sampled: its turns and the time, by which a stepper's and a servo's speed is told, and a stepper's steps. */
	const sampled = new Map<string, { readonly at: number; readonly turns: number; readonly steps?: number }>();
	const chargesOf = (part: string, at: number) => (): IBaseHalfBoardSteadyCharges | undefined => currents?.worked ? currents.chargesOf(part, at) : undefined;
	/** Samples the actuators at a moment of the run's own: a motor by its speed, a stepper at its steps, a servo by how far it went. */
	const sample = (at: number, parts: readonly string[]) => {
		for (const part of parts) {
			const now = actuators.now(part);
			const last = sampled.get(part);
			// A stepper at each of its steps and only then, where its rotor is as the step comes: the world moves it between its steps.
			if (!now || (now.is === 'servo' && last?.turns === now.turns) || (now.is === 'stepper' && last?.steps === now.steps)) {
				continue;
			}
			sampled.set(part, { at, turns: now.turns, steps: now.steps });
			const speed = now.is === 'motor' ? now.speed ?? 0 : last && at > last.at ? (now.turns - last.turns) / (at - last.at) : 0;
			steady!.sample(part, at, speed, now.turns, chargesOf(part, at));
		}
	};
	// The bodies are sampled at 0 and at each whole number of `every` from the start, at the end of a step of following time.
	const heat = actuators.heat;
	const everySteps = Math.max(1, Math.round((options.every ?? BASEHALF_BOARD_RUN_EVERY) * STEPS_A_SECOND));
	heat?.sample();

	// The parts on the buses (docs/specs/board-running.md, "The buses", D207): parts of registers, sensor chips among them, and
	// displays; all of them for the report, and on each bus those whose lines are the chip's.
	const chipPins = chipPart ? BASEHALF_BOARD_CHIP_PINS[chipPart.model.chip] : undefined;
	const chipPin = (pin: string) => `${chipPart!.name}.${pin}`;
	const busParts: IBusPart[] = [];
	/** Whether the net of a pin a part drives has nothing that reads a wave on it: no part but resistors and capacitors, and no watch (D213). */
	const quietWave = (part: IBaseHalfBoardCircuitPart, pin: string): boolean => {
		const node = nodeOf(part, pin);
		return !(options.watch ?? []).includes(node) && circuit.parts.every(other => other === part || other.model.is === 'resistor' || other.model.is === 'capacitor' || ![...other.nodes.values()].includes(node));
	};
	/** The temperature a sensor chip senses: of the body its model names, or of the air around the board at that moment (D210). */
	const temperatureOf = (map: IBaseHalfBoardRegisterMap | undefined, at: number): number => {
		const body = map?.body !== undefined ? actuators.heat?.now(map.body)?.celsius : undefined;
		return body ?? air(at);
	};
	for (const part of circuit.parts) {
		const model = part.model;
		if (model.is !== 'i2c' && model.is !== 'spi' && model.is !== 'ssd1306') {
			continue;
		}
		const bus = model.is === 'ssd1306' ? model.bus : model.is;
		const lines = bus === 'i2c' ? chipPins?.i2c : chipPins?.spi;
		const note = !chipPart
			? `The board has no microcontroller, so "${part.name}" is never addressed.`
			: !lines ? `An ${chipPart.model.chip} is run without ${bus === 'i2c' ? 'I2C' : 'SPI'} hardware of its own, so "${part.name}" is never addressed: a bus that firmware makes by toggling pins is not decoded.` : undefined;
		const map = model.is === 'ssd1306' ? undefined : model.map;
		const given = options.sense?.get(part.name);
		// The time a part that keeps time holds at the run's start: the request's, else its model's (D213).
		const time = model.is === 'ssd1306' ? undefined : options.times?.get(part.name) ?? model.time;
		const registers = model.is === 'ssd1306' ? undefined : new BaseHalfBoardRegisterPart(part.name, map, model.registers, {
			...model.is === 'spi' ? { read: model.read } : {},
			...note !== undefined ? { note } : {},
			...time !== undefined ? { time } : {},
			// A pin it drives whose net nothing but resistors and capacitors is on, and which is not watched, makes no edges of a wave.
			quiet: new Set(baseHalfBoardRegisterPins(map).filter(pin => quietWave(part, pin))),
			// What the request gives over time; where it gives none, a temperature of a body or the air, and a distance with nothing in front (D207).
			quantityAt: (quantity, at) => given?.(quantity, at) ?? (quantity === 'temperature' ? [temperatureOf(map, at)] : quantity === 'distance' ? [BASEHALF_BOARD_CHIP_FAR] : undefined)
		});
		const display = model.is === 'ssd1306' ? new BaseHalfBoardSsd1306(part.name, model.rows, model.pump) : undefined;
		const entry: IBusPart = { part, bus, registers, display, note, power: new BaseHalfBoardPowerSpans(), never: false, onBus: false, powered: false, from: 'none', drives: '', selected: false, held: false };
		busParts.push(entry);
		if (!chipPart || !lines || neverPowered) {
			continue;
		}
		// Each line of the part on the net of the chip's own pin of that name: two swapped, one on another net or in none, is not on the bus.
		const wanted: readonly (readonly [string, string])[] = bus === 'i2c'
			? [['SDA', chipPins!.i2c!.sda], ['SCL', chipPins!.i2c!.scl]]
			: model.is === 'ssd1306' ? [['MOSI', chipPins!.spi!.mosi], ['SCK', chipPins!.spi!.sck]] : [['MOSI', chipPins!.spi!.mosi], ['MISO', chipPins!.spi!.miso], ['SCK', chipPins!.spi!.sck]];
		const never = `"${part.name}" is not on the bus and never answers.`;
		const nodesOf = wanted.map(([pin, chipLine]) => ({ pin, chipLine, node: nodeOf(part, pin), busNode: nodeOfChipPin(chipLine) }));
		const swapped = bus === 'i2c' && nodesOf[0].node === nodesOf[1].busNode && nodesOf[1].node === nodesOf[0].busNode && nodesOf[0].node !== nodesOf[1].node;
		if (swapped) {
			found({ kind: 'not on the bus', where: `${part.name}.SDA`, message: `The two lines of "${part.name}" are swapped: its SDA is ${said(nodesOf[0].node)}, where ${chipPin(nodesOf[1].chipLine)}, the SCL of the bus, is, and its SCL is ${said(nodesOf[1].node)}, where ${chipPin(nodesOf[0].chipLine)}, the SDA of the bus, is. ${never}` }, [`${part.name}.SDA`, `${part.name}.SCL`]);
			continue;
		}
		let on = true;
		for (const { pin, chipLine, node, busNode } of nodesOf) {
			if (node !== busNode) {
				on = false;
				found({ kind: 'not on the bus', where: `${part.name}.${pin}`, message: `${part.name}.${pin} is ${said(node)}, and ${chipPin(chipLine)}, the ${pin} of the bus, is ${said(busNode)}. ${never}` }, [`${part.name}.${pin}`]);
			}
		}
		if (!on) {
			continue;
		}
		entry.onBus = true;
		// Two parts at one address both answer: found before the run, where both addresses are fixed.
		const address = fixedAddress(entry);
		const same = address === undefined ? undefined : busParts.find(other => other !== entry && other.onBus && other.bus === 'i2c' && fixedAddress(other) === address);
		if (same && address !== undefined) {
			found({ kind: 'same address', where: part.name, message: `"${part.name}" and "${same.part.name}" both have the address ${baseHalfBoardI2cAddressText(address)} on the bus of "${chipPart.name}": both answer at once, and what the chip reads is the two mixed.` }, []);
		}
		// A part without power is on the bus and answers nothing: it answers while it has power (D187), from its battery too (D213).
		const batteryPin = map?.battery?.pin;
		const viaBattery = batteryPin !== undefined && couldHavePower({ ...part, nodes: new Map([['VCC', nodeOf(part, batteryPin)], ['GND', nodeOf(part, 'GND')]]) });
		entry.never = !viaBattery && powerless(part, model.is === 'ssd1306' ? 'the display' : bus === 'i2c' ? 'the part on the I2C bus' : 'the part on the SPI bus');
	}
	/** The speed of the I2C bus's clock at its last start, which a part's `hertz` is held to (D207). */
	let i2cHertz = 0;
	/** Whether a pin a part on a bus reads beside its bus is low, high, or of no level now; a pin of no level is `floating` (D207). */
	const pinLevel = (entry: IBusPart, pin: string, what: string): 'low' | 'high' | undefined => {
		const node = nodeOf(entry.part, pin);
		const level = current().levelFor(entry.part, pin);
		if (level === 'low' || level === 'high') {
			return level;
		}
		const where = `${entry.part.name}.${pin}`;
		const apart = overAnother(current(), entry.part, pin);
		found({ kind: 'floating', where, at: seconds(now()), message: apart ? `${where}, ${what}, is ${said(node)}: ${apart}` : `${where}, ${what}, is ${said(node)}, which nothing holds to a level when the chip begins a transfer, so "${entry.part.name}" takes nothing of it: drive it from a pin, or hold it with a resistor or a wire to a level.` }, [where]);
		return undefined;
	};
	/** A part's clock held to its rating (D207). */
	const heldToHertz = (entry: IBusPart, hertz: number) => {
		const most = entry.registers?.hertz;
		if (most !== undefined && hertz > most * (1 + 1e-9)) {
			found({ kind: 'over rating', where: entry.part.name, at: seconds(now()), message: `The chip clocks its bus at ${hertzText(hertz)}, and "${entry.part.name}" takes ${hertzText(most)} at most, by its "hertz": a part beyond its timing may take wrong bits, which the run does not model.` }, []);
		}
	};
	const i2c = new BaseHalfBoardI2cBus(busParts.filter(entry => entry.bus === 'i2c' && entry.onBus).map((entry): IBaseHalfBoardI2cPart => ({
		answers: (address, at) => {
			if (!entry.powered || entry.held || (entry.registers && !entry.registers.answers(at))) {
				return false;
			}
			const model = entry.part.model;
			if (model.is === 'i2c' && typeof model.address === 'object') {
				let now: number | undefined;
				if (isBaseHalfBoardAddressPins(model.address)) {
					// Each pin a bit of the address, the first the highest (D213): a pin of no level leaves it at none.
					const levels = model.address.pins.map(pin => pinLevel(entry, pin, 'a pin that sets its address'));
					now = levels.every(level => level !== undefined) ? levels.reduce((sum, level) => sum * 2 + (level === 'high' ? 1 : 0), 0) + model.address.low : undefined;
				} else {
					const level = pinLevel(entry, model.address.pin, 'the pin that sets its address');
					now = level === 'low' ? model.address.low : level === 'high' ? model.address.high : undefined;
				}
				if (now === address) {
					entry.registers!.answered(now);
				}
				return now === address;
			}
			return fixedAddress(entry) === address;
		},
		begin: (at, read) => {
			heldToHertz(entry, i2cHertz);
			if (entry.registers) {
				entry.registers.begin(at, read);
			} else {
				entry.display!.time(at);
				entry.display!.i2cBegin();
			}
		},
		write: byte => entry.registers ? entry.registers.write(byte) : entry.display!.i2cWrite(byte),
		// A display gives nothing to read over a serial bus (p. 43): the line's pull-up reads 255.
		read: () => entry.registers ? entry.registers.read() : 0xff
	})));
	const spi: { count: number; hertz: number; mode: number; lsb: boolean; readonly bytes: { readonly at: number; readonly out: number; readonly in: number }[] } = { count: 0, hertz: 0, mode: 0, lsb: false, bytes: [] };
	/**
	 * The parts on the buses that read a pin beside their bus, at each moment
	 * the circuit is worked out (D207): a part on SPI whose select rose ends
	 * its transfer, and a display whose RES is low is held in its reset.
	 */
	/** What the pins a part of registers drives do at a time, put where the circuit takes them: answers whether that changed (D213). */
	const drivesNow = (entry: IBusPart, at: number): boolean => {
		if (!entry.registers || entry.registers.outputPins.length === 0) {
			return false;
		}
		const low = entry.registers.outputsAt(at);
		const text = [...low.keys()].join(',');
		if (text === entry.drives) {
			return false;
		}
		entry.drives = text;
		if (low.size === 0) {
			others.delete(entry.part.name);
		} else {
			others.set(entry.part.name, new Map(low));
		}
		return true;
	};
	/** The parts of registers whose pins may do otherwise after a write: those that drive pins (D213). */
	const driving = busParts.filter(entry => entry.registers && entry.registers.outputPins.length > 0);
	/**
	 * After the bus wrote to a part: the pins it drives may do otherwise,
	 * which the circuit takes at once, at the chip's moment, and their next
	 * change may come sooner, where a chip that runs stops (D213).
	 */
	const busWrote = () => {
		let changed = false;
		for (const entry of driving) {
			if (entry.onBus && entry.powered && drivesNow(entry, now())) {
				changed = true;
			}
		}
		if (changed) {
			solve();
		}
		stopFirst();
	};
	/** When a pin a part of registers drives may do otherwise next, after a time (D213). */
	const nextDrive = (after: number): number => {
		let next = Infinity;
		for (const entry of driving) {
			if (entry.onBus && entry.powered) {
				next = Math.min(next, entry.registers!.nextChange(after));
			}
		}
		return next;
	};
	const busLevels = () => {
		for (const entry of busParts) {
			if (!entry.onBus || !entry.powered) {
				continue;
			}
			const model = entry.part.model;
			if (entry.selected && entry.bus === 'spi') {
				const select = model.is === 'spi' ? model.select : 'CS';
				if (state.levelFor(entry.part, select) !== 'low') {
					entry.selected = false;
				}
			}
			if (entry.display && entry.part.nodes.has('RES')) {
				const held = state.levelFor(entry.part, 'RES') === 'low';
				if (held && !entry.held) {
					entry.display.reset();
				}
				entry.held = held;
			}
		}
	};
	// What the chip measures: the voltage each pin was given, and what was read of it.
	const supplyVolts = chipPart ? baseHalfBoardSupplyVolts(circuit, nodeOfChipPin(BASEHALF_BOARD_CHIP_SUPPLY[chipPart.model.chip].vcc)) : undefined;
	// A pin read the voltage it was given, or else the circuit's voltage of its net where the currents are worked out.
	const analog = new Map<string, { readonly given: number | undefined; read: number | undefined; against: number | undefined; times: number; reads: number | undefined; note: string | undefined; short?: number; sampling?: string }>();
	/** What the chip's sample-and-hold holds, over its GND, from its last measurement (D246). */
	let sampleHeld: number | undefined;
	for (const [pin, volts] of options.analog ?? []) {
		analog.set(pin, { given: volts, read: undefined, against: undefined, times: 0, reads: undefined, note: undefined });
	}
	// The texts sent to the chip's serial inputs, each with the pin it arrives on, and for each byte of a port that has not
	// arrived yet the text it is of, by the port's place in the chip's list of its ports.
	const sent: { readonly at: number; readonly text: string; readonly pin: string; taken: number }[] = [];
	const arriving: { taken: number }[][] = (chipPins?.serial ?? []).map(() => []);
	// What each port sends is read a line at a time, as a host reads it, and the lines that go to a port a line at a time are
	// sent after each answer (D190): by each port's place in the chip's list of its ports.
	const portOfOut = new Map((chipPins?.serial ?? []).map((port, index) => [port.out, index]));
	const linesSoFar: string[] = (chipPins?.serial ?? []).map(() => '');
	const hosts: (BaseHalfBoardSerialHost | undefined)[] = (chipPins?.serial ?? []).map(() => undefined);
	const streamed: BaseHalfBoardSerialHost[] = [];

	const lights = new Map<string, BaseHalfBoardTrace>(circuit.parts.filter(part => part.model.is === 'led').map(part => [part.name, new BaseHalfBoardTrace(true, BASEHALF_BOARD_RUN_LIST_MOST)]));
	const serial = new Map<string, { baud: number; text: string; sent: number }>();
	/** The buttons and contacts that are closed now, which join their two nets. */
	const pressed = new Set<string>(closedAtRest);
	// What a person holds down, and what a world closes, a button or a contact of an encoder (docs/specs/world-running.md,
	// "Controls" and "Senses"): a button is pressed while either holds it.
	const heldDown = new Set<string>();
	const closedBySense = new Set<string>();
	/** The parts a world senses, which are as their senses say. */
	const sensed = new Set<string>();
	const repress = () => {
		pressed.clear();
		heldDown.forEach(part => {
			if (!closedAtRest.has(part)) {
				pressed.add(part);
			}
		});
		closedBySense.forEach(part => pressed.add(part));
		// A button that is closed at rest is open while it is held down, and otherwise as its sense says, or closed (D187).
		for (const part of closedAtRest) {
			if (heldDown.has(part) || (sensed.has(part) && !closedBySense.has(part))) {
				pressed.delete(part);
			} else {
				pressed.add(part);
			}
		}
	};
	/**
	 * What follows time that the currents of a state take: the actuators' values, and the system clock of a chip whose
	 * firmware sets it, as an RP2040's, at which its core's current is drawn (D208).
	 */
	const valuesNow = (): ReadonlyMap<string, number> | undefined => {
		const values = actuators.any ? actuators.variables() : undefined;
		const hertz = chipOn ? chip?.hertz : undefined;
		if (hertz === undefined) {
			return values;
		}
		const all = new Map(values ?? []);
		all.set(`${chipPart!.name}${BASEHALF_BOARD_CHIP_HERTZ}`, hertz);
		return all;
	};
	/** What a world set of an input part while the board ran, applied when what it was doing has been worked out; and what it set for a time to come, in the order of the times. */
	const pending: (() => boolean)[] = [];
	const scheduled: { readonly at: number; readonly apply: () => boolean }[] = [];
	/** Whether the board is running now: what a world sets meanwhile waits for the moment to be worked out. */
	let busy = 0;
	/** The next step of following what follows time, as a count of steps. */
	let step = 1;
	/** The pins of the chip on a net that nothing but the inputs of actuators read, on which a change of level changes no current. */
	let quietPins = new Set<string>();
	/** What each pin of the chip did when the circuit was last worked out, or since on a quiet net. */
	const pinStates = new Map<string, BaseHalfBoardPinState>();
	/** Whether every pin is to be read again when the circuit is next worked out, and else the pins that changed since (D192). */
	let pinsStale = true;
	const pinsMoved = new Set<string>();
	/** The levels of the nets of quiet pins that changed since the circuit was last worked out, which it does not have. */
	const quietLevels = new Map<string, BaseHalfBoardLevel>();
	// The nets a pin of the chip or an output of logic is on, each with what it did.
	const nets = new Map<string, BaseHalfBoardTrace>();
	const traceOf = (node: string) => {
		let trace = nets.get(node);
		if (!trace) {
			trace = new BaseHalfBoardTrace(false, BASEHALF_BOARD_RUN_LIST_MOST);
			nets.set(node, trace);
		}
		return trace;
	};
	/**
	 * Each net's level as the run last worked it out, how long it was high
	 * before, and how often it rose, for a view that draws a net that
	 * switches faster than the eye follows by its share of the time high
	 * (D194). Being high from the start is no rise.
	 */
	const followed = new Map<string, { high: boolean; since: number; time: number; rises: number }>();
	const follow = (net: string, high: boolean, at: number) => {
		const one = followed.get(net);
		if (!one) {
			followed.set(net, { high, since: at, time: 0, rises: 0 });
		} else if (one.high !== high) {
			if (high) {
				one.rises++;
			} else {
				one.time += at - one.since;
			}
			one.high = high;
			one.since = at;
		}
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
	/**
	 * The chip while it has power, and whether it has: a chip runs from its
	 * reset at each power-up, a new one each time, whose cycles are counted
	 * from `chipBase`, the board's cycle at which it got its power (D187).
	 */
	let chip: IBaseHalfBoardChip | undefined;
	let chipOn = false;
	let chipBase = 0;
	const chipPower = new BaseHalfBoardPowerSpans();
	/**
	 * The capacitors of the board (D204): the pins of the chip that read a net
	 * whose voltage they carry, each with what it reads now, by its Schmitt
	 * trigger; the nets the report follows by their voltages, with their
	 * levels now; the spans in which the chip's RESET held it, and whether it
	 * holds it now; and the next moment at which a capacitor carries one of
	 * them past what changes it, and the time the chip is run to.
	 */
	const readAs = new Map<string, boolean>();
	const netAs = new Map<string, boolean>();
	const chipReset = new BaseHalfBoardPowerSpans();
	/** The spans its brown-out detector held the chip while it had power (D245). */
	const chipBrownOut = new BaseHalfBoardPowerSpans();
	let resetHeld = true;
	/**
	 * Its brown-out detector, where its fuses set it, and whether it holds the
	 * chip in reset now; the time from a reset's release to its first
	 * instruction, where its low fuse gives it; the moment it starts, once its
	 * resets let it go; and what held it last, which its MCUSR says when it
	 * starts (D245).
	 */
	const brownOut = chipPart ? baseHalfBoardBrownOut(chipPart.model.chip, chipPart.model.fuses) : undefined;
	let brownHeld = true;
	const startUp = chipPart ? baseHalfBoardStartUp(chipPart.model.chip, chipPart.model.fuses, clock) : undefined;
	let startsAt: number | undefined;
	let heldBy: BaseHalfBoardChipResetCause | undefined;
	let crossingAt = Infinity;
	let chipTarget = 0;
	/** The next moment a pin a part of registers drives may do otherwise, which a chip that runs stops at too (D213). */
	let driveAt = Infinity;
	/** A chip that runs stops at the first of a capacitor's moment and a part's drive that comes before where it runs to. */
	const stopFirst = () => {
		driveAt = driving.length > 0 ? nextDrive(now()) : Infinity;
		const first = Math.min(crossingAt, driveAt);
		if (inChip && chip?.stopAt) {
			chip.stopAt(first < chipTarget ? Math.ceil(first * clock - 1e-6) - chipBase : Infinity);
		}
	};
	/** The time the board was last advanced to, the moment that is being worked out, and whether the run has ended in its report. */
	let time = 0;
	let moment = 0;
	let inChip = false;
	let reported: IBaseHalfBoardRunReport | undefined;
	/** The chip's own time now, in seconds of the board's. */
	const chipTime = () => chip ? (chipBase + chip.cycles) / clock : 0;
	const now = () => inChip && chip ? chipTime() : moment;
	/** The place of a serial port in the chip's list of its ports, by its receiving pin as the chip names it, or the first; nothing for a pin that is none. */
	const portOf = (pin: string | undefined): number | undefined => {
		const port = pin === undefined ? 0 : chipPins?.serial?.findIndex(each => each.in === pin) ?? -1;
		return chipPins?.serial?.[port] ? port : undefined;
	};
	/**
	 * Gives the bytes of a text to a port's receiver from now on, a character
	 * a byte, each in its turn; answers what counts how many of them the
	 * receiver takes, and whether the chip has power to take them. A chip
	 * without power takes nothing: the text is said with none of its bytes
	 * taken (D187).
	 */
	const give = (text: string, port: number): { readonly at: number; readonly text: string; readonly pin: string; taken: number; readonly given: boolean } => {
		const pin = chipPins!.serial![port].in;
		if (!chip?.receive || !chipOn) {
			return { at: seconds(Math.max(time, moment)), text, pin, taken: 0, given: false };
		}
		const bytes = [...text].map(letter => letter.charCodeAt(0) & 0xff);
		const sending = { at: seconds(Math.max(time, chipTime())), text, pin, taken: 0, given: true };
		arriving[port].push(...bytes.map(() => sending));
		chip.receive(bytes, port);
		return sending;
	};
	/** Whether the circuit as it was last worked out is behind what a quiet clock has done since. */
	let behind = false;
	/** The lights that are lit now: by their currents where the state's are worked out, and by the levels otherwise. */
	let litNow: ReadonlySet<string> = state.lit;
	/**
	 * The level the run says of a net (docs/specs/board-running.md, "The level
	 * of a net that both reach", D187): its level, and where a weak high and a
	 * weak low both reach it and the currents are worked out, the level of its
	 * voltage, from the lowest of the levels that reach it to the highest:
	 * high from 0.6 of the way, low up to 0.3, and not known between.
	 */
	const levelOf = (node: string): BaseHalfBoardLevel => {
		// A net the capacitors carry is high and low by its voltage, as the run follows it (D204).
		const carried = netAs.get(node);
		if (carried !== undefined) {
			return carried ? 'high' : 'low';
		}
		const level = state.level(node);
		if (level !== 'unknown' || state.conflicted(node) || !currents?.worked) {
			return level;
		}
		const volts = currents.volts(node, now());
		const holders = state.holding?.(node);
		const of = (nodes: readonly string[]) => nodes.map(each => currents.volts(each, now())).filter((value): value is number => value !== undefined);
		const highs = holders ? of(holders.high) : [], lows = holders ? of(holders.low) : [];
		if (volts === undefined || highs.length === 0 || lows.length === 0) {
			return level;
		}
		const top = Math.max(...highs), bottom = Math.min(...lows);
		if (!(top > bottom)) {
			return level;
		}
		const share = (volts - bottom) / (top - bottom);
		return share >= 0.6 ? 'high' : share <= 0.3 ? 'low' : 'unknown';
	};

	/** Gives the logic the levels of its inputs and lets it settle. Answers whether an output changed what it does. */
	const runLogic = (): boolean => {
		let changed = false;
		for (const each of logics) {
			// Logic without power runs nothing (D187).
			if (each.stopped || !each.power.on) {
				continue;
			}
			for (const input of each.inputs) {
				// Over its own ground (D234).
				const level = state.levelFor(each.part, input.pin);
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

	/** The logic and the bridges take the levels of their inputs: answers whether an output of either changed what it does. */
	const settleParts = (): boolean => {
		const logicChanged = logics.length > 0 && runLogic();
		// A bridge told to drive while it has no power is `no power` at that moment (D187).
		const bridgesChanged = actuators.drive((part, pin) => state.levelFor(part, pin), others, now());
		return logicChanged || bridgesChanged;
	};

	/** What the levels of the circuit were last worked out from, as one text: the chip's pins, what the other parts drive, and what is pressed. */
	let levelsFrom: string | undefined;
	const levelsKey = (states: ReadonlyMap<string, BaseHalfBoardPinState>, given: ReadonlySet<string> | undefined): string => {
		// The MOSFETs that conduct by the currents, where they say so (D187), and the regulators that give by them (D211).
		let key = given ? `${[...given].join(',')}:` : '';
		if (givingGiven) {
			key += `${[...givingGiven].join(',')}/`;
		}
		for (const does of states.values()) {
			// A pin's pull-down (D208) has its own letter beside its pull-up's.
			key += does === 'pulldown' ? 'd' : does[0];
		}
		for (const [part, does] of others) {
			key += `|${part}`;
			for (const [pin, what] of does) {
				key += `,${pin}${what[0]}`;
			}
		}
		key += '|';
		for (const part of pressed) {
			key += `${part},`;
		}
		return key;
	};
	/** The MOSFETs that the currents had conduct when the levels were last worked out, which the levels follow (D187). */
	let conductingGiven: ReadonlySet<string> | undefined;
	/** The regulators that the currents had give when the levels were last worked out, which the levels follow too (D211). */
	let givingGiven: ReadonlySet<string> | undefined;
	/**
	 * The levels of the circuit, by the text of what they are worked out from
	 * (D192): a state does not change once it is worked out, so the states a
	 * wave's edges go between are worked out once and taken again.
	 */
	const levelsKept = new Map<string, IBaseHalfBoardCircuitState>();
	const levelsOf = (states: ReadonlyMap<string, BaseHalfBoardPinState>, key: string): IBaseHalfBoardCircuitState => {
		let known = levelsKept.get(key);
		if (!known) {
			known = solveBaseHalfBoardCircuit(circuit, states, pressed, others, conductingGiven ?? (givingGiven ? new Set() : undefined), givingGiven);
			if (levelsKept.size < LEVELS_KEPT) {
				levelsKept.set(key, known);
			}
		}
		return known;
	};
	const solveOnce = (natural = true) => {
		behind = false;
		quietLevels.clear();
		// What each pin of the chip does: read again where the chip said which pins changed, and every pin where it did not say,
		// or the chip is new (D192). A chip tells each change of a pin as it happens, so the others do what they did.
		const states = pinStates;
		if (!chip) {
			states.clear();
		} else if (pinsStale) {
			states.clear();
			for (const pin of chip.pins) {
				states.set(pin, chip.pin(pin));
			}
		} else {
			for (const pin of pinsMoved) {
				states.set(pin, chip.pin(pin));
			}
		}
		pinsStale = false;
		pinsMoved.clear();
		const at = now();
		// The levels follow the MOSFETs that conduct by the voltages of their gates, where the currents say other than the
		// levels did: once more at most (D187).
		for (let pass = 0; ; pass++) {
			// The levels are worked out from what the chip's pins do, what the other parts drive, and what is pressed: a moment that
			// changed none of it, as the end of a step where only time went on (D185), keeps them as they were.
			const levels = levelsKey(states, conductingGiven);
			if (levels !== levelsFrom) {
				// The circuit and the logic change each other until both rest: an output of logic may be an input of logic, and so
				// is a bridge's. What they rest at is what the levels were last worked out from.
				state = levelsOf(states, levels);
				let settled = levels;
				for (let round = 0; settleParts(); round++) {
					if (round === ROUNDS) {
						for (const each of logics) {
							if (!each.stopped) {
								each.stopped = true;
								each.does.clear();
								found({ kind: 'unsettled', where: each.part.name, at: seconds(now()), message: `The logic of "${each.part.name}" and the circuit around it do not come to rest: an output changes an input that changes it back, without a register between. It is stopped, and its outputs drive nothing.` }, []);
							}
						}
					}
					settled = levelsKey(states, conductingGiven);
					state = levelsOf(states, settled);
					if (round > ROUNDS) {
						break;
					}
				}
				levelsFrom = settled;
			}
			for (const { pins, ...finding } of state.findings) {
				found({ ...finding, at: seconds(at) }, pins ?? []);
			}
			// The run is in this state of its currents from now on: a state that is new is worked out, once. Its lights are lit
			// by their currents where those are worked out, and by the levels where they are not. What follows time, as a
			// motor's turning, is a state's too. A chip without power draws nothing and drives nothing (D187).
			for (const { pins, lasted, ...finding } of currents?.enter(at, chipPart && !chipOn ? undefined : states, others, pressed, state, valuesNow(), natural) ?? []) {
				found({ ...finding, at: seconds(at) }, pins, lasted);
			}
			// The levels follow the solve: the MOSFETs that conduct by their gates over their sources, and the regulators that give by
			// their inputs and enables (D187, D211).
			const conducting = currents?.conducting();
			const giving = currents?.giving();
			if (pass > 0 || !conducting || !giving || (sameSet(conducting, state.conducting ?? new Set()) && sameSet(giving, state.giving ?? new Set()))) {
				break;
			}
			conductingGiven = conducting;
			givingGiven = giving;
		}
		litNow = currents?.lit() ?? state.lit;
		// A net whose voltage the capacitors carry is high and low by its voltage, as the chip's inputs read it: high from 0.6 of the
		// chip's supply, low up to 0.3, and between the two what it was, as a Schmitt trigger reads (D204).
		const supplyNow = currents?.charges && chipPart ? currents.chipSupply(at) : undefined;
		const thresholds = supplyNow !== undefined && supplyNow > 0 ? baseHalfBoardInputLevels(BASEHALF_BOARD_CHIP_FIGURES[chipPart!.model.chip], supplyNow) : undefined;
		const groundNow = thresholds ? currents!.volts(nodeOfChipPin('GND'), at) ?? 0 : 0;
		const byVoltage = (node: string, last: boolean | undefined): boolean | undefined => {
			// Over the chip's ground, where the two are in one island (D234).
			const volts = thresholds && !state.conflicted(node) && currents!.moved(node) && currents!.joined(node, nodeOfChipPin('GND')) ? currents!.volts(node, at) : undefined;
			if (volts === undefined) {
				return undefined;
			}
			const share = (volts - groundNow) / supplyNow!;
			return share >= thresholds!.high - 1e-9 ? true : share <= thresholds!.low + 1e-9 ? false : last ?? false;
		};
		for (const net of circuit.nets) {
			const by = byVoltage(net, netAs.get(net));
			if (by === undefined) {
				netAs.delete(net);
			} else {
				netAs.set(net, by);
			}
			follow(net, by ?? state.level(net) === 'high', at);
		}
		floating = new Set();
		between = new Map();
		for (const [pin, does] of states) {
			const node = nodeOfChipPin(pin);
			// Over the chip's own ground (D234).
			const level: BaseHalfBoardLevel = chipPart ? state.levelFor(chipPart, pin) : state.level(node);
			if (does === 'input' || does === 'pullup' || does === 'pulldown') {
				// A pin that is in no net, or on a net that leads off the board, reads what comes: nothing is wrong with it.
				if (level === 'none' && held.has(node)) {
					floating.add(pin);
				}
				let high = level === 'high';
				const by = byVoltage(node, readAs.get(pin));
				if (by === undefined) {
					readAs.delete(pin);
				} else {
					// A net the capacitors carry (D204). Between the two levels at rest, its level is not known, as a divider's is (D187);
					// passing between them on its way, it is what it was.
					high = by;
					readAs.set(pin, by);
					const rest = currents!.restVolts(node);
					const share = rest === undefined ? undefined : (rest - groundNow) / supplyNow!;
					if (!by && share !== undefined && share > thresholds!.low + 1e-9 && share < thresholds!.high - 1e-9) {
						between.set(pin, { volts: currents!.volts(node, at)! - groundNow, supply: supplyNow! });
					}
				}
				if (by === undefined && level === 'unknown' && !state.conflicted(node)) {
					// A net that two drivers fight over is found as their conflict, and not again here.
					// Where the currents are worked out the net has a voltage, and the pin reads it against its thresholds.
					// Its net over the chip's own GND (D211).
					const onNet = currents?.volts(node), supply = currents?.chipSupply();
					const volts = onNet === undefined ? undefined : onNet - (currents?.volts(nodeOfChipPin('GND')) ?? 0);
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
			} else {
				readAs.delete(pin);
				if (chipPart!.nodes.has(pin)) {
					traceOf(node).set(level === 'high', at);
				}
			}
		}
		// The chip's own hardware that reads a pin at every moment, as its serial receiver while it is on, reads it as a port
		// read does; a pin of it in no net is read too, since that one pin is read whatever else of its port is (D175).
		for (const pin of chip?.reading?.() ?? []) {
			const node = nodeOfChipPin(pin);
			if (states.get(pin) === 'input' && state.levelFor(chipPart!, pin) === 'none' && (held.has(node) || node.startsWith('~'))) {
				const where = `${chipPart!.name}.${pin}`;
				const apart = overAnother(state, chipPart!, pin);
				found({ kind: 'floating', where, at: seconds(at), message: apart ? `The serial receiver of "${chipPart!.name}" is on and reads ${where}, which is ${said(node)}: ${apart}` : `The serial receiver of "${chipPart!.name}" is on and reads ${where}, which is ${said(node)}, and nothing holds it to a level: no driver, no resistor to one, and no pull-up, so the receiver takes noise for bytes. Turn on the pin's own pull-up before the receiver, give its net a resistor to the supply, or connect it to the part that sends to it.` }, [where]);
			}
		}
		for (const each of logics) {
			// The nets of logic that never had power are no net it drove.
			if (!each.power.ever) {
				continue;
			}
			for (const output of each.outputs) {
				traceOf(output.node).set(state.level(output.node) === 'high', at);
			}
		}
		// The nets the pins of a part of registers drive, as the nets of logic's outputs (D213).
		for (const entry of driving) {
			if (!entry.power.ever) {
				continue;
			}
			for (const pin of entry.registers!.outputPins) {
				const node = nodeOf(entry.part, pin);
				traceOf(node).set(state.level(node) === 'high', at);
			}
		}
		for (const [name, trace] of lights) {
			trace.set(litNow.has(name), at);
		}
		for (const net of watchedNets) {
			watch(net, levelOf(net), at);
		}
		// What the steppers and the servos read now: a step moves its joints at once, and what a world senses of them waits in
		// `pending` for this moment to be worked out again, as does a servo that begins to move, which draws.
		const read = actuators.read((part, pin) => state.levelFor(part, pin), at);
		// A stepper's steps are the moments of its speed.
		if (steady && steppers.length > 0) {
			sample(at, steppers);
		}
		return read;
	};

	/**
	 * Works the circuit out at the moment the run is at, after a change. At a
	 * moment that is the run's own (a change of the circuit, the end of a
	 * step), what follows time is first followed to it, with the circuit as it
	 * was; one where the circuit is only asked again is not such a moment, so
	 * that a run is the same however often it is asked. What a world sets
	 * meanwhile is applied at the same moment.
	 */
	const solve = (natural = true) => {
		busy++;
		try {
			if (natural && actuators.follows) {
				// A motor turns by the current its winding carried since it was last followed (D187).
				const at = now();
				// A servo turns, and draws, by the voltage of its VCC over its GND (D236); a stepper's driver, of its VM (D238).
				actuators.follow(at, part => currents?.motor(part, at), part => currents?.heater(part), (part, pin) => {
					const plus = part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin), minus = part.nodes.get('GND') ?? baseHalfBoardLoneNode(part.name, 'GND');
					const vcc = currents?.volts(plus, at), gnd = currents?.volts(minus, at);
					return vcc !== undefined && gnd !== undefined && currents!.joined(plus, minus) ? vcc - gnd : undefined;
				});
				currents?.followed(at);
				if (steady) {
					sample(now(), followedActuators);
				}
			}
			for (let round = 0; ; round++) {
				for (const apply of pending.splice(0)) {
					apply();
				}
				deferred = [];
				currents?.hold();
				let again: boolean;
				try {
					again = solveOnce(natural);
				} catch (error) {
					deferred = undefined;
					currents?.settle(true);
					throw error;
				}
				const held = deferred;
				deferred = undefined;
				// What has power now, by the circuit as it is: a part whose power came or went changes what drives it, and the
				// state worked out before that lasted no time, so that what it found and said is not. What the state before it
				// found up to this moment is kept, and so is logic that did not settle, which stays stopped (D187).
				const changed = power(now());
				currents?.settle(!changed);
				for (const each of held) {
					if (!changed || each.lasted || each.finding.kind === 'unsettled') {
						found(each.finding, each.pins);
					}
				}
				if ((pending.length === 0 && !again && !changed) || round > ROUNDS) {
					break;
				}
			}
			// What the parts on the buses read beside their buses: a select that rose, a display's reset (D207).
			busLevels();
			// The next moment a capacitor carries a net the run reads past what changes it: a chip that runs past it stops there (D204);
			// and the next moment a pin a part of registers drives may do otherwise (D213).
			crossingAt = nextCrossing(now());
			stopFirst();
		} finally {
			busy--;
		}
	};

	/**
	 * The first moment after `at` at which a capacitor carries what the run
	 * reads past the level that changes it (D204): the net of a pin that reads
	 * by its voltage, a net the report follows by its voltage, the chip's
	 * RESET, and its supply; and at which it carries a light, a diode, or a
	 * regulator past an end of its piece (D211); Infinity where none.
	 */
	const nextCrossing = (at: number): number => {
		if (!currents?.charges) {
			return Infinity;
		}
		let soonest = Infinity;
		// The moment the capacitors and windings take a light, a diode, or a regulator past an end of its piece (D211).
		const piece = currents.nextPieceChange(at, at + CROSSING_HORIZON);
		if (piece !== undefined && piece > at) {
			soonest = piece;
		}
		if (!chipPart) {
			return soonest;
		}
		const vcc = nodeOfChipPin('VCC'), gnd = nodeOfChipPin('GND');
		const reach = (of: readonly (readonly [string, number])[], level: number) => {
			const when = currents.crossing(of, level, at, at + CROSSING_HORIZON);
			if (when !== undefined && when > at && when < soonest) {
				soonest = when;
			}
		};
		// Where a net is at a share of the chip's supply: its voltage less the share of VCC's and the rest of GND's is 0.
		const seen = new Set<string>();
		const atShare = (node: string, share: number) => {
			const key = `${node}|${share}`;
			if (!seen.has(key)) {
				seen.add(key);
				reach([[node, 1], [vcc, -share], [gnd, share - 1]], 0);
			}
		};
		const supply = currents.chipSupply(at);
		const shares = supply !== undefined && supply > 0 ? baseHalfBoardInputLevels(BASEHALF_BOARD_CHIP_FIGURES[chipPart.model.chip], supply) : undefined;
		if (shares) {
			for (const [pin, high] of readAs) {
				atShare(nodeOfChipPin(pin), high ? shares.low : shares.high);
			}
			for (const [net, high] of netAs) {
				atShare(net, high ? shares.low : shares.high);
			}
		}
		const reset = chipPart.nodes.get('RESET');
		if (reset !== undefined && chipPower.on && currents.moved(reset)) {
			atShare(reset, resetHeld ? BASEHALF_BOARD_RESET_SHARES.release : BASEHALF_BOARD_RESET_SHARES.hold);
		}
		if (currents.moved(vcc) || currents.moved(gnd)) {
			reach([[vcc, 1], [gnd, -1]], BASEHALF_BOARD_CHIP_RUN_VOLTS);
			// Its brown-out detector's level of reset or of release (D245).
			if (brownOut && chipPower.on) {
				reach([[vcc, 1], [gnd, -1]], brownHeld ? brownOut.rises : brownOut.falls);
			}
		}
		return soonest;
	};

	/** The output of logic that is not known on the net of a pin, if there is one. */
	const unknownOn = (node: string): string | undefined => {
		for (const each of logics) {
			if (!each.power.on) {
				continue;
			}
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
			if (held.has(node) && circuitNow.levelFor(chipPart!, pin) !== 'high') {
				all = false;
				found({ kind: 'no pull-up', where: chipPin(pin), at: seconds(now()), message: `${chipPin(pin)}, the ${line} of the I2C bus, is ${said(node)}, which nothing holds high: a line of this bus is only ever pulled low, so it needs a resistor from its net to a high level. No part answers on the bus until it has one.` }, [chipPin(pin)]);
			}
		}
		return all;
	};

	/**
	 * What the chip did of itself (D212): a reset it made, to be started again
	 * when its run returns; its resets so far; the blocks not run that its
	 * firmware used; what the run's host heard of its USB; and where the run
	 * cannot go on, the moment and why, and the moment it ended there.
	 */
	let restarting: BaseHalfBoardChipResetCause | undefined;
	const chipResets: { readonly at: number; readonly cause: BaseHalfBoardChipResetCause }[] = [];
	const notRunSaid: { readonly block: string; readonly at: number; readonly register: string; readonly says: string }[] = [];
	const usbRecord = new BaseHalfBoardUsbRecord(BASEHALF_BOARD_RUN_LIST_MOST, seconds);
	let halt: { readonly at: number; readonly message: string } | undefined;
	let ended: number | undefined;
	/** The machine's time at the start, by which a run too slow for it stops (D212); and how often the loop of a run has asked. */
	const machineStart = options.machine?.();
	let asked = 0;
	/** Whether the run has taken more of the machine's time for each second of the board's than it may: it stops there, and says why. */
	const tooSlow = (): boolean => {
		if (!options.machine || machineStart === undefined || halt) {
			return halt !== undefined;
		}
		const spent = (options.machine() - machineStart) / 1000;
		const board = now();
		if (spent < BASEHALF_BOARD_RUN_SLOWEST.after || spent <= BASEHALF_BOARD_RUN_SLOWEST.ratio * board) {
			return false;
		}
		const hertz = chipOn ? chip?.hertz : undefined;
		halt = {
			at: board, message: `The run stopped at ${seconds(board)} s of the board's time, after ${Number(spent.toFixed(1))} s of the machine's: ${board > 0 ? `${Math.round(spent / board)} s` : 'all of it'} for each second of the board's, more than the ${BASEHALF_BOARD_RUN_SLOWEST.ratio} s a run may take, so it would spin.${hertz !== undefined ? ` ${chipPart!.name} ran at ${Number((hertz / 1e6).toPrecision(4))} MHz then.` : ''} Run it for less, or find what of the board asks so much of the machine.`
		};
		return true;
	};
	/** What the chip tells the circuit: heard while it has power, so that a chip that lost its power invents nothing (D187). */
	let events: IBaseHalfBoardChipEvents | undefined;
	/** Works out once which pins of the chip are on a net that nothing but the inputs of actuators read. */
	let quietOf: ((pins: readonly string[]) => Set<string>) | undefined;
	if (chipPart && !neverPowered) {
		events = baseHalfBoardHeard(() => chipOn && chip !== undefined, {
			pinsChanged: pins => {
				if (!quietChange(pins)) {
					if (pins) {
						pins.forEach(pin => pinsMoved.add(pin));
					} else {
						pinsStale = true;
					}
					solve();
				}
			},
			read: pins => {
				for (const pin of pins) {
					// A pin that the chip itself has taken since, as its serial port takes its sending pin, reads nothing of the net.
					if (floating.has(pin) && chip!.pin(pin) === 'input') {
						const where = `${chipPart.name}.${pin}`;
						const from = unknownOn(nodeOfChipPin(pin));
						found(from
							? { kind: 'unknown', where, at: seconds(now()), message: `The firmware reads ${where}, and ${from}, the output of logic on its net "${nodeOfChipPin(pin)}", is not known: a register it comes from was never reset or written with a known value.` }
							: { kind: 'floating', where, at: seconds(now()), message: `The firmware reads ${where}, and ${overAnother(current(), chipPart, pin) ?? `nothing holds its net "${nodeOfChipPin(pin)}" to a level: no driver, no resistor to one, and no pull-up.`}` }, [where]);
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
				// A line of the port ends at its line feed, without a carriage return before it: an answer to lines that go to it (D190).
				const port = portOfOut.get(pin);
				if (port !== undefined) {
					if (byte === 0x0a) {
						const ended = linesSoFar[port].endsWith('\r') ? linesSoFar[port].slice(0, -1) : linesSoFar[port];
						linesSoFar[port] = '';
						hosts[port]?.answer(ended, now());
					} else if (linesSoFar[port].length < LINE_MOST) {
						linesSoFar[port] += String.fromCharCode(byte);
					}
				}
			},
			i2cStart: hertz => {
				i2cHertz = hertz;
				i2c.start(Math.round(hertz));
			},
			i2cAddress: (address, read) => i2c.address(address, read, seconds(now()), carries()),
			i2cWrite: byte => {
				const heard = i2c.write(byte);
				// A part of registers takes what is written at the byte's acknowledge, and the pins it drives follow it (D213).
				if (driving.length > 0) {
					busWrote();
				}
				return heard;
			},
			i2cRead: acknowledged => i2c.read(acknowledged),
			i2cStop: () => i2c.stop(),
			spi: (out, hertz, mode = 0, lsb = false) => {
				const at = seconds(now());
				// The parts selected now, by the levels of their selects as the firmware's pins leave them (D207).
				const answers: { readonly entry: IBusPart; readonly byte: number }[] = [];
				for (const entry of busParts) {
					if (entry.bus !== 'spi' || !entry.onBus || !entry.powered) {
						continue;
					}
					const model = entry.part.model;
					const select = model.is === 'spi' ? model.select : 'CS';
					const level = pinLevel(entry, select, 'its select');
					if (level !== 'low') {
						entry.selected = false;
						continue;
					}
					if (!entry.selected) {
						entry.selected = true;
						if (entry.registers?.answers(at)) {
							entry.registers.begin(at);
						}
						entry.display?.time(at);
					}
					heldToHertz(entry, hertz);
					// A part samples its data on the edge its modes say: a byte in another mode is not decided, and it takes none of it.
					const modes = model.is === 'spi' ? model.modes : [0, 3];
					if (!modes.includes(mode)) {
						found({ kind: 'wrong mode', where: entry.part.name, at, message: `The chip sends on its SPI bus in mode ${mode}, and "${entry.part.name}" takes ${modes.length === 1 ? 'mode' : 'modes'} ${modes.join(' and ')} by its data sheet: it samples its data on the other edge of the clock, which the run cannot decide, so it takes nothing of the byte and sends nothing back. Set the mode with SPI.beginTransaction(SPISettings(…, SPI_MODE${modes[0]})), or ${rp2040 ? 'SSPCR0\'s SPO and SPH' : 'SPCR\'s CPOL and CPHA'}.` }, []);
						continue;
					}
					// A part takes its bits highest first: a byte sent lowest first comes to it turned about, and goes back so.
					const byte = lsb ? turnedAbout(out) : out;
					if (entry.registers) {
						const back = entry.registers.answers(at) ? entry.registers.transfer(byte) : undefined;
						if (back !== undefined) {
							answers.push({ entry, byte: lsb ? turnedAbout(back) : back });
						}
					} else if (entry.display && !entry.held) {
						const dc = pinLevel(entry, 'DC', 'its D/C#');
						if (dc !== undefined) {
							entry.display.take(byte, dc === 'high');
						}
					}
				}
				if (answers.length > 1) {
					const where = `${answers[1].entry.part.name}.MISO`;
					found({ kind: 'conflict', where, at, message: `"${answers[0].entry.part.name}" and "${answers[1].entry.part.name}" are both selected while the chip sends on its SPI bus, and both drive MISO: what the chip reads is the two mixed. Select one part at a time.` }, [where]);
				}
				const lines = chipPins!.spi;
				const miso = lines ? nodeOfChipPin(lines.miso) : undefined;
				// Where no part sends, what comes in is what the net of MISO gives.
				const came = answers.length > 0 ? answers.reduce((all, one) => all & one.byte, 0xff)
					: miso === undefined ? 0 : chipPart.nodes.has(lines!.miso) && miso === nodeOfChipPin(lines!.mosi) ? out : current().levelFor(chipPart, lines!.miso) === 'high' ? 0xff : 0;
				if (driving.length > 0) {
					busWrote();
				}
				spi.count++;
				spi.hertz = Math.round(hertz);
				spi.mode = mode;
				spi.lsb = lsb;
				if (spi.bytes.length < BASEHALF_BOARD_RUN_LIST_MOST) {
					spi.bytes.push({ at, out, in: came });
				}
				return came;
			},
			measure: (what, reference, steps, sampling) => {
				// The chip's supply is its VCC over its GND in the state of its currents, where they are worked out; the voltage of
				// its reference pin, which the firmware chose, is that pin's over its GND there (D195).
				let refNote: string | undefined;
				let against: number | undefined;
				if (typeof reference === 'object') {
					const pin = chipPart.nodes.has(reference.pin) ? currents?.volts(nodeOfChipPin(reference.pin), now()) : undefined;
					const ground = currents?.volts(nodeOfChipPin('GND'), now()) ?? 0;
					against = pin !== undefined && pin - ground > 0 ? pin - ground : undefined;
					// An RP2040's ADC has no other reference than its supply, ADC_AVDD (D208).
					const choice = rp2040 ? `, as ${chipPart.name}'s ADC measures against it alone` : ', or choose the chip\'s supply or its own reference in the firmware';
					refNote = against === undefined ? `The firmware measures against ${chipPin(reference.pin)}, the reference from outside the chip, which ${!chipPart.nodes.has(reference.pin) ? 'the part does not name in "pins"' : !currents ? 'has no voltage, since the currents of the board are not worked out' : 'no source reaches'}, so ${chipPart.name}'s readings are 0: give the pin its voltage on the board${choice}.` : undefined;
				} else {
					against = reference ?? currents?.chipSupply(now()) ?? supplyVolts;
				}
				// A voltage that is a whole count of steps is that count, whatever its last binary digits say.
				const reading = (volts: number) => against === undefined ? 0 : Math.min(steps - 1, Math.max(0, Math.floor(volts / against * steps + 1e-9)));
				// The chip's sample-and-hold (D246): a capacitor of its own that the multiplexer joins to what it measures, through its own
				// resistance, from what it held of the channel before, until it holds: what the conversion reads is its voltage then, over
				// the chip's GND. It charges from a pin's net as a member of the state, with the board's capacitors and windings, and from
				// a voltage inside the chip, or one the request gives, through its own resistance alone.
				const sampleHold = sampling && currents ? BASEHALF_BOARD_CHIP_FIGURES[chipPart.model.chip].sampleHold : undefined;
				const ground = nodeOfChipPin('GND');
				const holdAt = now() + (sampling?.hold ?? 0);
				let sampled: { readonly volts: number; readonly ohms: number; readonly from: number } | undefined;
				if (sampling && sampleHold && currents) {
					const took = (on: string | number, from: number, seconds: number, end: number) => {
						// A pin on the chip's own GND is at 0 V over it.
						const given = typeof on === 'number' ? on : analog.get(chipPin(on))?.given ?? (nodeOfChipPin(on) === ground ? 0 : undefined);
						return given !== undefined ? { volts: given + (from - given) * Math.exp(-seconds / (sampleHold.ohms * sampleHold.farads)), ohms: 0 }
							: typeof on === 'string' ? currents.sampled(nodeOfChipPin(on), ground, sampleHold, from, seconds, end - seconds) : undefined;
					};
					// It holds no charge as the run starts, its plate at the VCC/2 its other end is on.
					let from = sampleHeld ?? (currents.chipSupply(now()) ?? 0) / 2;
					// What it had in turn before, each up to the next.
					let left = (sampling.before ?? []).reduce((sum, each) => sum + Math.max(0, each.seconds), 0);
					for (const each of sampling.before ?? []) {
						left -= Math.max(0, each.seconds);
						if (each.seconds > 0) {
							from = took(each.of, from, each.seconds, holdAt - sampling.seconds - left)?.volts ?? from;
						}
					}
					const charged = took(what, from, sampling.seconds, holdAt);
					sampleHeld = charged?.volts ?? from;
					sampled = charged && { ...charged, from };
				}
				if (typeof what === 'number') {
					// A voltage inside the chip is no pin of the board, and is not in the report.
					return reading(sampled?.volts ?? what);
				}
				const at = chipPin(what);
				const of = analog.get(at) ?? { given: undefined, read: undefined, against: undefined, times: 0, reads: undefined, note: undefined, short: 0 };
				analog.set(at, of);
				// A voltage the request gives takes the place of the circuit's.
				// At the chip's moment, with what its capacitors carry then (D204), and over the chip's own GND (D211); taken by its
				// sample-and-hold where the chip has one (D246).
				const netAt = sampled ? holdAt : now();
				const pinVolts = of.given === undefined ? currents?.volts(nodeOfChipPin(what), netAt) : undefined;
				const net = pinVolts === undefined ? undefined : Math.round((pinVolts - (currents?.volts(ground, netAt) ?? 0)) * 1e9) / 1e9;
				of.read = net === undefined ? undefined : sampled?.volts ?? net;
				const volts = of.given ?? of.read;
				of.against = against;
				of.times++;
				of.reads = volts === undefined ? 0 : reading(volts);
				// Where it read a step or more away from its net, the most it was so says why.
				const short = sampled && net !== undefined && against !== undefined ? Math.abs(sampled.volts - net) : 0;
				if (sampled && sampleHold && sampling && net !== undefined && against !== undefined && short >= against / steps && short > (of.short ?? 0)) {
					of.short = short;
					const tau = (sampled.ohms + sampleHold.ohms) * sampleHold.farads;
					const figure = (value: number) => Number(value.toPrecision(3));
					of.sampling = `${at} read ${figure(sampled.volts)} V at ${seconds(holdAt)} s where its net was at ${figure(net)} V: ${chipPart.name}'s ADC took it on its sample-and-hold of ${figure(sampleHold.farads * 1e12)} pF for ${figure(sampling.seconds * 1e6)} \u00b5s, from the ${figure(sampled.from)} V it held before, through the source's ${figure(sampled.ohms / 1000)} k\u03a9 and its own ${figure(sampleHold.ohms / 1000)} k\u03a9: ${figure(sampling.seconds / tau)} of their time constant of ${figure(tau * 1e6)} \u00b5s.`;
				}
				of.note = volts === undefined ? `No voltage was given for ${at}, so it reads 0: give one with "analog" in the request, as { "${at}": 1.65 }.`
					: refNote ?? (against === undefined ? `The supply voltage of "${chipPart.name}" is not known, since no supply and no regulator holds its VCC, so ${at} reads 0.`
						: of.sampling);
				return of.reads;
			},
			received: (_byte, taken, port = 0) => {
				const of = arriving[port]?.shift();
				if (of && taken) {
					of.taken++;
				}
			},
			// The chip reset itself: it stopped, and is started again when its run returns (D212).
			restarted: cause => {
				restarting = cause;
			},
			// A block the run does not run is said once, at the first write that uses it, with what is not run of it.
			notRun: (block, register) => {
				if (!notRunSaid.some(each => each.block === block) && notRunSaid.length < BASEHALF_BOARD_RUN_LIST_MOST) {
					const says = BASEHALF_BOARD_CHIP_DESCRIPTIONS[chipPart.model.chip].notRun.find(each => each.block === block)?.says ?? '';
					notRunSaid.push({ block, at: seconds(now()), register, says });
				}
			},
			halted: why => {
				halt ??= { at: now(), message: `The run stopped at ${seconds(now())} s: ${chipPart.name}'s ${why}` };
			},
			goOn: () => !tooSlow(),
			usb: heard => usbRecord.hear(heard, now())
		});
		// The pins on a net that nothing but the inputs of actuators read (a step driver's STEP and DIR, a servo's SIG), or
		// nothing at all: a change of their level changes no current (docs/specs/world-running.md, "A stepper").
		const readers = actuators.readers;
		const onNode = new Map<string, string[]>();
		for (const part of circuit.parts) {
			for (const [pin, node] of part.nodes) {
				onNode.set(node, [...onNode.get(node) ?? [], `${part.name}.${pin}`]);
			}
		}
		const watchedNodes = new Set(options.watch ?? []);
		quietOf = pins => new Set(pins.filter(pin => {
			const node = nodeOfChipPin(pin), own = `${chipPart.name}.${pin}`;
			return !watchedNodes.has(node) && (onNode.get(node) ?? []).every(on => on === own || (readers.get(node) ?? []).includes(on));
		}));
	}

	/**
	 * The moment the chip last lost its power, at which it gets none again; the supply pins that last lacked their levels; and
	 * the most its supply was at a moment its levels gave it power and its voltage did not, which says why a chip that never ran
	 * did not (D187).
	 */
	let downAt: number | undefined;
	let lacked: readonly string[] | undefined;
	let shortOf: number | undefined;
	/** The supply pin that was short, and the least it runs from: an AVR chip's VCC from 1.8 V, an RP2040's DVDD from 1.05 V (D208). */
	let shortPin = 'VCC';
	let shortLeast = BASEHALF_BOARD_CHIP_RUN_VOLTS;
	/** Where the way from the supply stopped at the moment the chip's supply was at its most, which `shortOf` says (D195). */
	let shortStops: string | undefined;
	/** The chip before the one that runs now, whose EEPROM the next keeps. */
	let lastChip: IBaseHalfBoardChip | undefined;
	/**
	 * A power-up: a chip from its reset, as at the start of a run, whose working memory is 0; or, where its power stays, a
	 * start from its reset by its RESET or by its watchdog, which keeps what such a reset keeps (D212). `base` is the cycle it
	 * starts at, where it is not the moment's own.
	 */
	const powerUp = (at: number, powered = true, cause: BaseHalfBoardChipResetCause = powered ? 'power' : 'pin', base = Math.round(at * clock)) => {
		chipBase = base;
		// An RP2040 is given its flash, which it reads only where the flash has power as it starts, and its USB's host, which
		// answers while the USB's supply has power too (D208).
		let chipOptions: IBaseHalfBoardChipOptions | undefined;
		if (rp2040) {
			const on = flashPart !== undefined && baseHalfBoardHasLevels(state, flashPart);
			if (flashPart && !on) {
				noFlash(`${flashPart.name}, its flash, has no power as it starts`, at);
			}
			const usb = usbWired && baseHalfBoardReaches(state, rp2040, 'USB_VDD');
			usbAnswered ||= usb;
			chipOptions = { ...flashPart?.model.is === 'flash' ? { flash: { bytes: flashPart.model.bytes, on } } : {}, usb };
		}
		// A new chip's EEPROM is the file its model names (D212); a chip after it keeps the one before it had.
		chip = makeChip(chipPart!.model.chip, clock, firmware ?? new Uint8Array(0), events!, lastChip, { ...chipOptions, ...!lastChip && options.eeprom ? { eeprom: options.eeprom } : {}, reset: lastChip ? cause : 'power' });
		lastChip = chip;
		chipOn = true;
		pinsStale = true;
		if (powered) {
			chipPower.up(at);
		}
		if (quietOf) {
			quietPins = quietOf(chip.pins);
			quietOf = undefined;
		}
	};
	/** A power-down: the chip stops where it is, its pins let go, and what was arriving at its serial input is lost. */
	const powerDown = (at: number, powered = true) => {
		chipOn = false;
		chip?.stop?.();
		chip = undefined;
		// Its USB device's pull-up goes with it (D212).
		usbRecord.detach(at);
		moment = at;
		downAt = at;
		readAs.clear();
		if (powered) {
			chipPower.down(at);
		}
		arriving.forEach(port => port.length = 0);
		linesSoFar.fill('');
		i2c.stop();
		floating = new Set();
		between = new Map();
	};
	/**
	 * Whether the chip's RESET holds it in reset now (D204): a RESET in no net,
	 * or on a net that no source reaches, is held high by the chip's own
	 * pull-up, and lets it run. Where the currents give its net a voltage, the
	 * chip is held once RESET falls to 0.2 of its supply and let go once it
	 * rises to 0.9, and between the two it does what it did; a chip whose power
	 * comes is held until RESET rises to 0.9. Otherwise a low level holds it.
	 */
	const resetHolds = (at: number, supply: number | undefined): boolean => {
		// The chip's reset pin: an AVR chip's RESET, an RP2040's RUN (D208).
		const node = chipPart!.nodes.get(BASEHALF_BOARD_CHIP_SUPPLY[chipPart!.model.chip].reset);
		if (node === undefined) {
			resetHeld = false;
			return false;
		}
		const volts = currents?.worked && supply !== undefined && supply > 0 ? currents.volts(node, at) : undefined;
		if (volts !== undefined) {
			const share = (volts - (currents!.volts(nodeOfChipPin('GND'), at) ?? 0)) / supply!;
			// An RP2040's RUN is held and let go where its inputs read low and high, by its IOVDD (D208).
			const figures = BASEHALF_BOARD_CHIP_FIGURES[chipPart!.model.chip];
			const levels = figures.resetAtInputs ? baseHalfBoardInputLevels(figures, supply!) : undefined;
			const shares = levels ? { hold: levels.low, release: levels.high } : BASEHALF_BOARD_RESET_SHARES;
			resetHeld = share >= shares.release - 1e-9 ? false : share <= shares.hold + 1e-9 ? true : resetHeld;
		} else {
			resetHeld = state.levelFor(chipPart!, BASEHALF_BOARD_CHIP_SUPPLY[chipPart!.model.chip].reset) === 'low';
		}
		return resetHeld;
	};

	/**
	 * Whether the chip's brown-out detector holds it in reset now (D245): where
	 * its fuses set it and the currents give its supply, from the moment its
	 * supply falls below its level less half its hysteresis to the moment it
	 * rises above its level and half of it, and from its power-on until then.
	 * A reset it makes while the chip had power is in the chip's resets.
	 */
	const brownOutHolds = (at: number, supply: number | undefined): boolean => {
		if (!brownOut || supply === undefined || !currents?.worked) {
			return false;
		}
		const was = brownHeld;
		brownHeld = supply <= brownOut.falls + 1e-9 ? true : supply >= brownOut.rises - 1e-9 ? false : brownHeld;
		if (brownHeld && !was && chipOn) {
			chipResets.push({ at: seconds(at), cause: 'brown-out' });
		}
		return brownHeld;
	};

	/**
	 * Whether each part that needs power has it, by the circuit as it is now
	 * (docs/specs/board-running.md, "Power over time", D187): one whose power
	 * came starts from its beginning, and one whose power went stops. A chip
	 * has it while its supply pins reach their levels and, where the currents
	 * are worked out, while its supply is at least what any grade of it runs
	 * from. Answers whether what drives the circuit changed.
	 */
	const power = (at: number): boolean => {
		let changed = false;
		if (chipPart && !neverPowered) {
			// A supply pin that a weak high and a weak low both reach has power by its voltage, where the currents give one.
			const kind = chipPart.model.chip, vcc = BASEHALF_BOARD_CHIP_SUPPLY[kind].vcc, figures = BASEHALF_BOARD_CHIP_FIGURES[kind];
			const supplyPins = baseHalfBoardSupplyPins(chipPart);
			// Where the currents of the state are worked out, it has power by the solve alone: each supply pin and its ground reached by
			// a source, and its supply what it runs from; otherwise by its levels (D211).
			const solved = currents?.worked === true && currents.worksNow;
			const pins = [...supplyPins, 'GND'].filter(pin => solved ? currents!.volts(nodeOfChipPin(pin), at) === undefined : !baseHalfBoardReaches(state, chipPart, pin, currents?.worked === true));
			const supply = pins.length === 0 ? currents?.chipSupply(at) : undefined;
			// Each supply pin over the ground against the least it runs from: an AVR chip's VCC from 1.8 V, an RP2040's three (D208).
			const ground = pins.length === 0 && currents?.worked ? currents.volts(nodeOfChipPin('GND'), at) ?? 0 : 0;
			const short = pins.length !== 0 || !currents?.worked ? undefined : supplyPins.map(pin => ({
				pin, least: figures.runVolts?.[pin] ?? BASEHALF_BOARD_CHIP_RUN_VOLTS,
				volts: pin === vcc ? supply : (currents.volts(nodeOfChipPin(pin), at) ?? 0) - ground
			})).find(each => each.volts !== undefined && each.volts < each.least - 1e-9);
			const supplied = pins.length === 0 && short === undefined;
			// Its RESET holds it while it is low, its own as much as its power's (D204); and its brown-out detector while its supply is
			// below its level, from when it falls below the level less half its hysteresis to when it rises above the level and half
			// of it (D245).
			const pinHolds = supplied && resetHolds(at, supply);
			const brownHolds = supplied && brownOutHolds(at, supply);
			const holds = pinHolds || brownHolds;
			// Power that comes while the chip waits, held or starting: its power-on is what it starts from, unless its RESET holds it
			// (D204); and what held it since, which its MCUSR says (D245).
			if (!chipOn && supplied && !chipPower.on && (holds || downAt !== at)) {
				chipPower.up(at);
				heldBy = 'power';
			}
			if (pinHolds) {
				heldBy = heldBy === 'brown-out' ? 'brown-out' : 'pin';
			} else if (brownHolds && heldBy !== 'power') {
				heldBy = 'brown-out';
			}
			// Once its resets let it go, it starts after its start-up time (D245).
			const released = supplied && !holds && !chipOn;
			if (!released) {
				startsAt = undefined;
			} else if (startUp !== undefined && startsAt === undefined) {
				startsAt = at + startUp;
			}
			const wants = supplied && !holds && (chipOn || startsAt === undefined || at >= startsAt - 1e-12);
			if (!supplied) {
				if (pins.length > 0) {
					lacked = pins.map(pin => `${chipPart.name}.${pin}`);
				} else if (short) {
					if (!(short.volts! <= (shortOf ?? -Infinity))) {
						shortStops = currents ? baseHalfBoardWherePowerStops(circuit, chipPart, { volts: node => currents!.volts(node), low: node => state.level(node) === 'low' }, name => pressed.has(name), short.pin, short.least) : undefined;
					}
					shortOf = Math.max(shortOf ?? 0, short.volts!);
					shortPin = short.pin;
					shortLeast = short.least;
				}
			}
			if (chipOn && !wants) {
				powerDown(at, !supplied);
				changed = true;
			} else if (!chipOn && wants && downAt !== at) {
				// It starts from what reset it: its power-on, its RESET, its brown-out detector, or its watchdog (D245).
				const cause = heldBy ?? 'pin';
				startsAt = undefined;
				heldBy = undefined;
				powerUp(at, false, cause);
				changed = true;
			}
			// Power that goes while the chip waits; and the spans RESET held it.
			if (!chipOn && !supplied && chipPower.on) {
				chipPower.down(at);
			}
			if (brownHolds !== chipBrownOut.on) {
				if (brownHolds) {
					chipBrownOut.up(at);
				} else {
					chipBrownOut.down(at);
				}
			}
			if (pinHolds !== chipReset.on) {
				if (pinHolds) {
					chipReset.up(at);
				} else {
					chipReset.down(at);
				}
			}
			if (!supplied) {
				resetHeld = true;
				brownHeld = true;
				heldBy = undefined;
			}
		}
		for (const each of logics) {
			const wants = !each.never && baseHalfBoardHasLevels(state, each.part);
			if (wants !== each.power.on) {
				changed = true;
				each.does.clear();
				if (wants) {
					// From its beginning: its registers as its netlist begins them.
					each.logic = new BaseHalfBoardLogic(each.netlist);
					each.stopped = false;
					each.unknownSince.clear();
					each.outputs.forEach(output => each.unknownSince.set(output.pin, at));
					others.set(each.part.name, each.does);
					each.power.up(at);
				} else {
					others.delete(each.part.name);
					each.power.down(at);
				}
			}
		}
		for (const each of clocks) {
			const wants = !each.never && baseHalfBoardHasLevels(state, each.part);
			if (wants !== each.power.on) {
				changed = true;
				if (wants) {
					// Low, and rising half a period after its power came.
					each.since = at;
					each.edges = 0;
					each.high = false;
					others.set(each.part.name, new Map([['OUT', 'low']]));
					each.power.up(at);
				} else {
					others.delete(each.part.name);
					each.power.down(at);
				}
			}
		}
		for (const each of resets) {
			const wants = !each.never && baseHalfBoardHasLevels(state, each.part);
			if (wants !== each.power.on) {
				changed = true;
				if (wants) {
					// Its line held low for its time from when its power came.
					each.until = at + each.seconds;
					each.released = false;
					others.set(each.part.name, new Map([['OUT', 'low']]));
					each.power.up(at);
				} else {
					others.delete(each.part.name);
					each.power.down(at);
				}
			}
		}
		// A part on a bus answers while it has power; at a power-up its registers and its display start from their reset (D187, D207).
		// A part with a battery has power from it while its supply gives none, and goes from one to the other with no power-down (D213).
		for (const each of busParts) {
			if (!each.onBus) {
				continue;
			}
			const map = each.part.model.is === 'i2c' || each.part.model.is === 'spi' ? each.part.model.map : undefined;
			const supply = !each.never && baseHalfBoardHasLevels(state, each.part);
			const battery = !supply && !each.never && map?.battery !== undefined && baseHalfBoardReaches(state, each.part, map.battery.pin) && baseHalfBoardReaches(state, each.part, 'GND');
			const from = supply ? 'supply' : battery ? 'battery' : 'none';
			if (from === each.from) {
				continue;
			}
			const was = each.from;
			each.from = from;
			each.powered = from !== 'none';
			each.selected = false;
			if (was === 'none') {
				each.registers?.powerUp(at, from as 'supply' | 'battery');
				each.display?.powerUp();
				each.power.up(at);
			} else if (from === 'none') {
				each.registers?.powerDown(at);
				each.display?.powerDown();
				each.power.down(at);
			} else {
				each.registers?.powerSwitch(at, from);
			}
			if (drivesNow(each, at)) {
				changed = true;
			}
		}
		return changed;
	};

	if (neverPowered) {
		// A board whose microcontroller nothing could give power stands as it is: its currents are those of its one state.
		for (const { pins, ...finding } of currents?.enter(0, undefined, others, pressed, state) ?? []) {
			found(finding, pins);
		}
		litNow = currents?.lit() ?? state.lit;
	} else {
		// What has power at the start, by the levels before anything drives; then the circuit, by which it may lose it at once.
		power(0);
		solve();
	}

	/**
	 * The run ends where it cannot go on (D212): a chip whose time stands still,
	 * or a run too slow for the machine. It says so at the chip, and runs no
	 * further.
	 */
	const end = (at: number, message: string) => {
		found({ kind: 'stopped', where: chipPart?.name ?? circuit.parts[0]?.name ?? 'board', at: seconds(at), message }, []);
		ended = at;
		moment = at;
		time = Math.max(time, at);
		chip?.stop?.();
	};
	/** Runs the chip up to a time, while it has power; a chip that loses its power on the way stops there. */
	const runChip = (to: number): boolean => {
		if (chip && chipOn) {
			inChip = true;
			chipTarget = to;
			try {
				chip.run(Math.round(to * clock) - chipBase);
			} finally {
				inChip = false;
			}
			// A chip that cannot go on ends the run there (D212).
			if (halt) {
				end(halt.at, halt.message);
				return true;
			}
			// A chip that reset itself starts again from its reset at that moment, its power as it was (D212).
			if (restarting && chip) {
				const cause = restarting;
				restarting = undefined;
				const at = chipTime(), base = chipBase + chip.cycles;
				powerDown(at, false);
				downAt = undefined;
				chipResets.push({ at: seconds(at), cause });
				// With a start-up time it starts again after it, as from every reset (D245).
				if (startUp !== undefined) {
					heldBy = cause;
					startsAt = at + startUp;
				} else {
					powerUp(at, false, cause, base);
				}
				solve();
				return true;
			}
		}
		// Whether a capacitor's moment, found while the chip ran, came first, where the chip stopped (D204); or a part's drive that is
		// still to come (D213).
		return crossingAt < to || (driveAt < to && driveAt > moment);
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
		follow(node, each.high, now());
		let changed = false;
		for (const logic of logics) {
			if (logic.stopped || !logic.power.on) {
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
	/** The circuit as it is now, worked out again where a quiet clock, or a pin on a quiet net, has gone on since. That is no moment of the run's own. */
	const current = () => {
		if (behind) {
			solve(false);
		}
		return state;
	};

	/**
	 * A change of pins that are all on quiet nets, each from one level to the
	 * other, as a step driver's STEP: the circuit's currents and every other
	 * level stay as they are, so only the nets' rises and the actuators that
	 * read them are told. Answers whether the change was such.
	 */
	const quietChange = (pins: readonly string[] | undefined): boolean => {
		if (!pins || pins.length === 0 || quietPins.size === 0) {
			return false;
		}
		for (const pin of pins) {
			const before = pinStates.get(pin), after = chip!.pin(pin);
			if (!quietPins.has(pin) || (before !== 'high' && before !== 'low') || (after !== 'high' && after !== 'low')) {
				return false;
			}
		}
		const at = now();
		for (const pin of pins) {
			const after = chip!.pin(pin) as 'high' | 'low';
			pinStates.set(pin, after);
			const node = nodeOfChipPin(pin);
			quietLevels.set(node, after);
			follow(node, after === 'high', at);
			if (chipPart!.nodes.has(pin)) {
				traceOf(node).set(after === 'high', at);
			}
		}
		behind = true;
		let changed: boolean;
		busy++;
		try {
			changed = actuators.read((part, pin) => quietLevels.get(part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin)) ?? state.levelFor(part, pin), at);
			if (steady && steppers.length > 0) {
				sample(at, steppers);
			}
		} finally {
			busy--;
		}
		// What a world sensed of a step, and a servo that begins to move, are worked out at this moment.
		if (pending.length > 0 || changed) {
			solve();
		}
		return true;
	};

	/** Sets an input part as a world says. Answers whether it changed. */
	const applySensed = (part: string, value: BaseHalfBoardSensed): boolean => {
		const model = circuit.parts.find(each => each.name === part)?.model;
		const close = (name: string, closed: boolean) => {
			if (closedBySense.has(name) === closed) {
				return false;
			}
			if (closed) {
				closedBySense.add(name);
			} else {
				closedBySense.delete(name);
			}
			return true;
		};
		let changed = false;
		if (value.is === 'closed' && model?.is === 'button') {
			// A button closed at rest that a sense first names is as the sense says from then on.
			const first = !sensed.has(part);
			sensed.add(part);
			changed = close(part, value.closed) || (first && closedAtRest.has(part));
		} else if (value.is === 'cycles' && model?.is === 'encoder') {
			const [a, b] = baseHalfBoardEncoderContacts(value.cycles);
			changed = close(baseHalfBoardContact(part, 'A'), a);
			changed = close(baseHalfBoardContact(part, 'B'), b) || changed;
		} else if (value.is === 'wiper' && model?.is === 'potentiometer') {
			return actuators.setWiper(part, value.wiper);
		} else if (value.is === 'reads' && model?.is === 'sensor') {
			return actuators.setSensed(`${part}.${value.output}`, value.reads);
		}
		if (changed) {
			repress();
		}
		return changed;
	};

	/** The logic parts with outputs that are not known now: which outputs, since when, and why as far as the logic says it of itself. */
	const unknown = (): IBaseHalfBoardRunUnknown[] => {
		current();
		const parts: IBaseHalfBoardRunUnknown[] = [];
		for (const each of logics) {
			if (each.stopped || !each.power.on) {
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
		/** Each actuator's report with its last steady stretch, where it had one (D187). */
		const withSteady = (said: Record<string, IBaseHalfBoardRunActuator>): Record<string, IBaseHalfBoardRunActuator> => {
			for (const [name, entry] of Object.entries(said)) {
				const stretch = steady?.report(name, entry.is === 'servo');
				if (stretch) {
					said[name] = { ...entry, steady: stretch };
				}
			}
			return said;
		};
		/** The spans a part had power, for the report: none where it had it for the whole run, or where the board did not run. */
		// The spans in which the chip's RESET held it while it had power, where it did (D204).
		const heldInReset = () => {
			if (!chipReset.ever) {
				return {};
			}
			return { reset: chipReset.report(ran, BASEHALF_BOARD_RUN_LIST_MOST, seconds) ?? [[0, seconds(ran)] as const] };
		};
		// The spans in which its brown-out detector held it while it had power, where it did (D245).
		const heldByBrownOut = () => chipBrownOut.ever ? { brownOut: chipBrownOut.report(ran, BASEHALF_BOARD_RUN_LIST_MOST, seconds) ?? [[0, seconds(ran)] as const] } : {};
		const poweredOf = (spans: BaseHalfBoardPowerSpans, never: boolean) => {
			const said = never ? undefined : spans.report(ran, BASEHALF_BOARD_RUN_LIST_MOST, seconds);
			return said ? { powered: said } : {};
		};
		// What follows time is followed to the end, which is the run's own moment.
		if (!neverPowered && actuators.follows) {
			solve();
		}
		current();
		// Each capacitor's ripple to the end of the run, and the second it ends in (D206).
		for (const { pins, ...finding } of currents?.ended(ran) ?? []) {
			found({ ...finding, at: seconds(ran) }, pins);
		}
		// An output of logic that is still not known when the run ends: since when, and by what the logic says of itself.
		for (const each of unknown()) {
			for (const output of each.outputs) {
				const where = `${each.part}.${output.pin}`;
				found({ kind: 'unknown', where, at: output.since, message: `${where} is not known ${output.since > 0 ? `from ${output.since} s to` : 'from the start to'} the end of the run. ${each.why}` }, [where]);
			}
		}
		// A part whose power never came, though something could have given it some, is `no power` at 0 (D187).
		if (chipPart && !neverPowered && !chipPower.ever) {
			const why = shortOf !== undefined
				? `its supply, its ${shortPin} over its GND, was ${shortOf > 0 ? `${Number(shortOf.toPrecision(3))} V at most` : '0 V'}, below the ${shortLeast} V it needs to run`
				: undefined;
			if (why) {
				const where = `${chipPart.name}.${shortPin}`;
				// Where the way from the supply stopped at the moment its supply was at its most (D195).
				found({ kind: 'no power', where, at: 0, message: `${chipPart.name} had no power at any moment of the run: ${why}, so the microcontroller never ran.${shortStops ? ` The way from the supply stops at ${shortStops}.` : ''}` }, [where]);
			} else {
				for (const where of lacked ?? [`${chipPart.name}.${BASEHALF_BOARD_CHIP_SUPPLY[chipPart.model.chip].vcc}`]) {
					const wanted = where.endsWith('.GND') ? 'low' : 'high';
					// Where the way from the supply, or back to its ground, stops, as the run ends (D211).
					const stops = wayStops(chipPart, where.slice(where.indexOf('.') + 1));
					found({ kind: 'no power', where, at: 0, message: `${where} does not reach a ${wanted} level at any moment of the run, so the microcontroller had no power and never ran: ${stops ? `the way ${wanted === 'low' ? 'back to the supply\'s ground' : 'from the supply'} stops at ${stops}.` : 'what could give it power, a switch or a regulator\'s enable, never did.'}` }, [where]);
				}
			}
		}
		for (const [each, what] of [...logics.map(one => [one, 'the logic'] as const), ...clocks.map(one => [one, 'the clock'] as const), ...resets.map(one => [one, 'the reset'] as const), ...busParts.filter(one => one.onBus).map(one => [one, one.display ? 'the display' : one.bus === 'i2c' ? 'the part on the I2C bus' : 'the part on the SPI bus'] as const)]) {
			if (!each.never && !each.power.ever) {
				noPower(each.part, what, true);
			}
		}
		// A frequency and its duty are of one span, from the first rise to the last, which is said with them (D175).
		const regularly = (ended: ReturnType<BaseHalfBoardTrace['end']>) => ({ frequency: hertz(ended.frequency!), duty: Number((ended.duty ?? 0).toFixed(3)), from: seconds(ended.from!), to: seconds(ended.to!) });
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
		// A part inside another, as an RP2040's core regulator, has its chip's figures, which are the chip's data sheet's (D208).
		const figuresSaid = circuit.parts.filter(part => part.within === undefined).map(part => [part.name, baseHalfBoardFiguresSaid(part, circuit.electrical?.parts.get(part.name), currents?.worked === true, options.world !== undefined, { avalanches: currents?.avalanching.has(part.name) === true, lead: currents?.leads.has(part.name) === true })] as const).filter((entry): entry is readonly [string, IBaseHalfBoardRunFigures] => entry[1] !== undefined);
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
			ok: findings.length === 0,
			ran,
			// The spans in which the chip and each logic part had power, where they did not have it for the whole run (D187).
			...chipPart ? {
				chip: {
					part: chipPart.name, is: chipPart.model.chip, clock,
					// The system clock its firmware ran it at last, for a chip whose firmware sets it from its crystal (D208).
					...lastChip?.hertz !== undefined ? { hertz: lastChip.hertz } : {},
					...rp2040 && chipPower.ever && !usbAnswered ? { note: `No host answered the USB of "${rp2040.name}": ${usbWired ? 'its USB_VDD had no power when it started' : 'its USB_DP and USB_DM are not both on nets'}, so its USB's CDC port, the Serial of the Arduino core, sent to nobody.` } : {},
					...poweredOf(chipPower, neverPowered), ...heldInReset(), ...heldByBrownOut(),
					// The resets it made of itself, and the blocks not run that its firmware used (D212).
					...chipResets.length > 0 ? { resets: chipResets.slice(0, BASEHALF_BOARD_RUN_LIST_MOST) } : {},
					...notRunSaid.length > 0 ? { notRun: notRunSaid } : {}
				}
			} : {},
			...logics.some(each => !each.never) ? { logic: Object.fromEntries(logics.filter(each => !each.never).map(each => [each.part.name, { gates: each.logic.gates, registers: each.logic.registers, edges: each.logic.edges, ...poweredOf(each.power, false) }])) } : {},
			serial: [...serial].map(([pin, line]) => ({ pin, baud: line.baud, text: line.text.length > serialMost ? line.text.slice(-serialMost) : line.text, ...line.sent > serialMost ? { sent: line.sent } : {} })),
			...sent.length > 0 ? { serialIn: sent.map(each => ({ pin: chipPin(each.pin), at: each.at, text: each.text, taken: each.taken })) } : {},
			...streamed.length > 0 ? { streamed: streamed.map(host => host.report()) } : {},
			lights: lightReport,
			nets: netReport,
			...i2c.used && chipPins?.i2c ? { i2c: { sda: chipPin(chipPins.i2c.sda), scl: chipPin(chipPins.i2c.scl), ...i2c.report() } } : {},
			...spi.count > 0 && chipPins?.spi ? { spi: { mosi: chipPin(chipPins.spi.mosi), miso: chipPin(chipPins.spi.miso), sck: chipPin(chipPins.spi.sck), hertz: spi.hertz, mode: spi.mode, ...spi.lsb ? { order: 'lsb' as const } : {}, count: spi.count, bytes: spi.bytes } } : {},
			...busParts.some(entry => entry.registers) ? { devices: Object.fromEntries(busParts.filter(entry => entry.registers).map(entry => [entry.part.name, entry.registers!.report(entry.bus === 'i2c' ? { address: fixedAddress(entry) ?? (entry.part.model as { readonly address: IBaseHalfBoardAddressPin }).address.low } : { select: `${entry.part.name}.${(entry.part.model as { readonly select: string }).select}` }, ran, air(0))])) } : {},
			...busParts.some(entry => entry.display) ? { displays: Object.fromEntries(busParts.filter(entry => entry.display).map(entry => [entry.part.name, entry.display!.report(entry.bus, fixedAddress(entry))])) } : {},
			...analog.size > 0 ? { analog: Object.fromEntries([...analog].map(([pin, of]) => [pin, { ...of.given !== undefined ? { volts: of.given } : of.read !== undefined ? { volts: Number(of.read.toPrecision(3)) } : {}, ...of.times > 0 && of.against !== undefined ? { against: of.against } : {}, times: of.times, ...of.reads !== undefined ? { reads: of.reads } : {}, ...of.note !== undefined ? { note: of.note } : {} }])) } : {},
			// A list of changes cut at its most says how many it kept (D187).
			...watched.size > 0 ? { watched: Object.fromEntries([...watched].map(([name, of]) => [name, { changes: of.changes, ...of.changes + 1 > of.at.length ? { kept: of.at.length } : {}, at: of.at }])) } : {},
			...currents ? { currents: currents.report(ran) } : {},
			...actuators.names.length > 0 ? { actuators: withSteady(actuators.report(ran)) } : {},
			...heat ? { heat: heat.report(ran, everySteps / STEPS_A_SECOND, currents?.worked === true) } : {},
			// The figures each part was run with that are no part's own, and the ratings no figure of its own holds it to (D196).
			...figuresSaid.length > 0 ? { figures: Object.fromEntries(figuresSaid) } : {},
			// What the run's host met on the chip's USB (D212).
			...usbRecord.any ? { usb: usbRecord.report() } : {},
			findings: findings.map(found => found.finding),
			notModelled: `${currents?.worked ? BASEHALF_BOARD_RUN_NOT_MODELLED_AT_REST : BASEHALF_BOARD_RUN_NOT_MODELLED}${heat ? ` ${BASEHALF_BOARD_RUN_NOT_MODELLED_HEAT}` : ''}`
		};
	};

	const change = (part: string, down: boolean): boolean => {
		if (neverPowered || reported || !buttons.includes(part) || heldDown.has(part) === down) {
			return false;
		}
		const before = current();
		const levels = circuit.nets.map(net => before.level(net));
		if (down) {
			heldDown.add(part);
		} else {
			heldDown.delete(part);
		}
		repress();
		moment = Math.max(time, chipTime());
		solve();
		return circuit.nets.some((net, index) => state.level(net) !== levels[index]);
	};

	return {
		chip: chipPart && { part: chipPart.name, is: chipPart.model.chip, clock },
		get powered() {
			return !chipPart || chipOn;
		},
		runs: !neverPowered,
		lights: [...lights.keys()],
		buttons,
		get time() {
			return time;
		},
		advance(to: number): void {
			if (neverPowered || reported || ended !== undefined || !(to > time)) {
				return;
			}
			// From one edge of a clock to the next, in the order of their times; the chip runs up to each.
			for (; ;) {
				// A run that cannot go on has ended (D212); one too slow for the machine ends at the moment it is.
				if (ended === undefined && ++asked % 1024 === 0 && tooSlow()) {
					end(moment, halt!.message);
				}
				if (ended !== undefined) {
					return;
				}
				let next: IRunningClock | undefined;
				let at = Infinity;
				for (const each of clocks) {
					// A clock makes edges while it has power, from when it got it (D187).
					if (!each.power.on) {
						continue;
					}
					const edge = each.since + (each.edges + 1) * each.half;
					if (edge < at) {
						at = edge;
						next = each;
					}
				}
				// A pin a part of registers drives that does otherwise, at an edge of its wave or a step of its count, is a moment of the
				// run as a clock's edge is, and comes before one at the same time (D213).
				const drives = driving.length > 0 ? Math.max(moment, nextDrive(moment)) : Infinity;
				const driveNext = drives <= at;
				if (driveNext) {
					at = drives;
				}
				// A reset is let go at its time, before a clock's edge at the same time.
				const reset = resets.find(each => each.power.on && !each.released && each.until <= at && each.until <= to);
				// What a world set for a time to come is applied at its time; then the end of a step of following what follows
				// time (docs/specs/world-running.md, "The run"); both before a clock's edge at the same time.
				const sensed = scheduled[0];
				// A line's wait that runs out is a moment of the run, before what comes after it (D190).
				let waitEnds = Infinity;
				for (const host of hosts) {
					const deadline = host?.deadline;
					if (deadline !== undefined && deadline < waitEnds) {
						waitEnds = deadline;
					}
				}
				const stepsEnd = (actuators.follows || currents?.batteries) ? step / STEPS_A_SECOND : Infinity;
				// A capacitor that carries a net the run reads past what changes it, before anything else at the same time (D204).
				if (crossingAt <= Math.min(at, to, reset?.until ?? Infinity, waitEnds, sensed?.at ?? Infinity, stepsEnd, startsAt ?? Infinity)) {
					const when = crossingAt;
					if (runChip(when)) {
						continue;
					}
					moment = when;
					crossingAt = Infinity;
					solve();
					continue;
				}
				// The chip starts once its start-up time from a reset's release has passed (D245).
				if (startsAt !== undefined && startsAt <= at && startsAt <= to && startsAt <= (reset?.until ?? Infinity) && startsAt <= waitEnds && startsAt <= (sensed?.at ?? Infinity) && startsAt <= stepsEnd) {
					moment = Math.max(moment, startsAt);
					solve();
					continue;
				}
				// Each run of the chip up to a moment stops sooner where a capacitor's moment comes first, which is taken first (D204).
				if (reset) {
					if (runChip(reset.until)) {
						continue;
					}
					moment = reset.until;
					reset.released = true;
					others.get(reset.part.name)!.set('OUT', 'high');
					solve();
					continue;
				}
				if (waitEnds <= to && waitEnds <= at && waitEnds <= (sensed?.at ?? Infinity) && waitEnds <= stepsEnd) {
					if (runChip(waitEnds)) {
						continue;
					}
					moment = waitEnds;
					for (const host of hosts) {
						if (host?.deadline === waitEnds) {
							host.runOut(waitEnds);
						}
					}
					continue;
				}
				if (sensed && sensed.at <= at && sensed.at <= to) {
					if (runChip(sensed.at)) {
						continue;
					}
					scheduled.shift();
					moment = sensed.at;
					if (sensed.apply()) {
						solve();
					}
					continue;
				}
				const stepEnds = (actuators.follows || currents?.batteries) ? step / STEPS_A_SECOND : Infinity;
				if (stepEnds <= at && stepEnds <= to) {
					if (runChip(stepEnds)) {
						continue;
					}
					step++;
					moment = stepEnds;
					solve();
					if (heat && (step - 1) % everySteps === 0) {
						heat.sample();
					}
					continue;
				}
				if ((!next && !driveNext) || at > to) {
					if (runChip(to)) {
						continue;
					}
					break;
				}
				if (runChip(at)) {
					continue;
				}
				moment = at;
				if (driveNext) {
					let moved = false;
					for (const entry of driving) {
						if (entry.onBus && entry.powered && drivesNow(entry, at)) {
							moved = true;
						}
					}
					if (moved) {
						solve();
					}
					// The next drive is after this one, whatever way the circuit was worked out.
					stopFirst();
					continue;
				}
				tick(next!);
			}
			moment = to;
			time = to;
		},
		press: part => change(part, true),
		release: part => change(part, false),
		send: (text, pin) => {
			// The port whose receiving pin it names, or the first.
			const port = portOf(pin);
			if (port === undefined || reported || neverPowered) {
				return false;
			}
			const sending = give(text, port);
			sent.push(sending);
			return sending.given;
		},
		stream: (lines, pin) => {
			const port = portOf(pin);
			if (port === undefined || reported || neverPowered) {
				return false;
			}
			// Lines that go to the port already are stopped: a port is sent one file at a time.
			hosts[port]?.stop();
			const where = chipPin(chipPins!.serial![port].in);
			const host = new BaseHalfBoardSerialHost({ ...lines, at: now() }, where, text => give(text, port), (at, message) => found({ kind: 'no answer', where, at: seconds(at), message }, [where]));
			hosts[port] = host;
			streamed.push(host);
			host.start(Math.max(time, now()));
			return true;
		},
		stopStream: pin => {
			const port = portOf(pin);
			if (port !== undefined) {
				hosts[port]?.stop();
			}
		},
		get streams() {
			return streamed.map(host => ({ pin: host.pin, ...host.now() }));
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
		level: net => {
			current();
			return levelOf(net);
		},
		volts: net => {
			current();
			return currents?.volts(net, time);
		},
		highFor: net => {
			current();
			const one = followed.get(net);
			return one ? { time: one.time + (one.high ? time - one.since : 0), rises: one.rises } : undefined;
		},
		carried: () => {
			current();
			return currents?.carriedTo(time);
		},
		get serial() {
			return [...serial].map(([pin, line]) => ({ pin, baud: line.baud, text: line.text.length > serialMost ? line.text.slice(-serialMost) : line.text, sent: line.sent }));
		},
		get findings() {
			return findings.map(found => ({ ...found.finding, pins: found.pins }));
		},
		get unknown() {
			return unknown();
		},
		actuators: actuators.names,
		actuator: part => {
			const now = actuators.now(part);
			// The current of its winding now, and the current at rest it goes toward in the state the run is in (D187).
			const amps = now?.is === 'motor' ? currents?.windingAmps(part) : undefined;
			const rest = now?.is === 'motor' ? currents?.motorAmps(part) : undefined;
			return now && (amps !== undefined ? { ...now, amps, ...rest !== undefined ? { rest } : {} } : now);
		},
		displays: busParts.filter(entry => entry.display).map(entry => entry.part.name),
		display: part => {
			const entry = busParts.find(each => each.part.name === part);
			return entry?.display?.now();
		},
		bodies: heat?.bodies ?? [],
		body: name => heat?.now(name),
		// What the winding carried up to the end of the last step of a millisecond, to which the board's run followed it.
		charge: part => actuators.charge(part),
		move: (motions, at) => {
			if (reported) {
				return;
			}
			const apply = () => {
				let changed = false;
				for (const [part, motion] of motions) {
					changed = actuators.setMotion(part, motion, at) || changed;
				}
				return changed;
			};
			if (busy > 0 || inChip) {
				pending.push(apply);
				return;
			}
			if (apply() && !neverPowered) {
				moment = Math.max(time, chipTime());
				solve();
			}
		},
		lose: (part, steps) => actuators.lose(part, steps),
		holds: part => actuators.holds(part, (each, pin) => current().levelFor(each, pin)),
		told: part => actuators.told(part, (each, pin) => current().levelFor(each, pin)),
		sense: (part, value, at) => {
			if (reported) {
				return;
			}
			// A sensor chip takes what the world gives from its time on, and makes its readings at its own rate (D207).
			if (value.is === 'quantity') {
				busParts.find(entry => entry.part.name === part)?.registers?.set(value.quantity, value.values, at);
				return;
			}
			const apply = () => applySensed(part, value);
			// While the board runs, what is set waits for the moment to be worked out; one for a time to come waits for it.
			if (busy > 0 || inChip) {
				pending.push(apply);
				return;
			}
			if (at > time) {
				let index = scheduled.length;
				while (index > 0 && scheduled[index - 1].at > at) {
					index--;
				}
				scheduled.splice(index, 0, { at, apply });
				return;
			}
			if (apply() && !neverPowered) {
				moment = Math.max(time, chipTime());
				solve();
			}
		},
		report: () => reported ??= report()
	};
}

/**
 * Whether an entry of a request's `serial` sends lines a line at a time
 * (D190), which only such an entry has. It is told here and not by `hasKey`:
 * the type check of the board engine's bundle reads this module, and it
 * takes nothing of `vs/base`.
 */
function sendsLines(send: IBaseHalfBoardSend | IBaseHalfBoardLinesSend): send is IBaseHalfBoardLinesSend {
	return (send as Partial<IBaseHalfBoardLinesSend>).lines !== undefined;
}

/**
 * Runs a board for a time of the chip's own, with the presses of the
 * request, and reports what it did. A circuit whose chip has no power is
 * reported without a run.
 */
export function runBaseHalfBoard(circuit: IBaseHalfBoardCircuit, firmware: Uint8Array | undefined, makeChip: BaseHalfBoardChipMaker, request: IBaseHalfBoardRunRequest, options: IBaseHalfBoardRunnerOptions = {}): IBaseHalfBoardRunReport {
	// A body is sampled as often as the request asks; without `every`, 201 samples at most, further apart for a longer run, as a world's joints (D195).
	const every = baseHalfBoardRunEvery(request.for, options.every);
	const runner = startBaseHalfBoardRun(circuit, firmware, makeChip, { ...options, every, ...request.analog ? { analog: request.analog } : {} });
	// What the request gives the board's parts over the run is set ahead of it, a stretch at a time, each at its own times (D210).
	const driver = request.given && request.given.length > 0 ? new BaseHalfBoardGivenDriver(request.given, (part, value, at) => runner.sense(part, value, at)) : undefined;
	const advance = (to: number) => {
		if (!driver) {
			runner.advance(to);
			return;
		}
		for (; ;) {
			const before = runner.time;
			const until = Math.min(to, (Math.floor(before / GIVEN_STRETCH + 1e-9) + 1) * GIVEN_STRETCH);
			driver.until(until);
			runner.advance(until);
			// A board that does not run, as one whose chip nothing could give power, stands where it is.
			if (until >= to || !(runner.time > before)) {
				return;
			}
		}
	};
	const presses: { part: string; at: number; changed: boolean }[] = [];
	// The moments a button changes or text is sent, in order; the chip runs from one to the next. At one moment a button is let go before one is pressed, and text is sent last.
	// Lines sent a line at a time begin at their moment, and go on after each answer (D190).
	// A picture of a display is taken at its moment, after what else happens then (D207).
	const moments: { readonly at: number; readonly part?: string; readonly down?: boolean; readonly text?: string; readonly lines?: IBaseHalfBoardLinesSend; readonly pin?: string; readonly picture?: number }[] = [
		...request.presses.flatMap(press => [{ at: press.at, part: press.part, down: true }, { at: press.at + press.for, part: press.part, down: false }]),
		...(request.serial ?? []).map(send => sendsLines(send) ? { at: send.at, lines: send, pin: send.pin } : { at: send.at, text: send.text, pin: send.pin })
	].filter(moment => moment.at < request.for);
	(request.pictures ?? []).forEach((picture, index) => moments.push({ at: Math.min(picture.at, request.for), part: picture.part, picture: index }));
	const order = (moment: typeof moments[number]) => moment.picture !== undefined ? 3 : moment.text !== undefined || moment.lines ? 2 : Number(moment.down);
	// The sort keeps the order of the request for what is equal.
	moments.sort((a, b) => a.at - b.at || order(a) - order(b));
	const pictures = new Map<string, { at: number; pixels: number }[]>();
	for (const moment of moments) {
		advance(moment.at);
		if (moment.picture !== undefined) {
			const shown = runner.display(moment.part!);
			if (shown) {
				request.picture?.(moment.picture, shown);
				const list = pictures.get(moment.part!) ?? [];
				list.push({ at: moment.at, pixels: baseHalfBoardDisplayPixels(shown) });
				pictures.set(moment.part!, list);
			}
		} else if (moment.lines) {
			runner.stream(moment.lines, moment.pin);
		} else if (moment.text !== undefined) {
			runner.send(moment.text, moment.pin);
		} else if (moment.down) {
			presses.push({ part: moment.part!, at: moment.at, changed: runner.press(moment.part!) });
		} else {
			runner.release(moment.part!);
		}
	}
	advance(request.for);
	driver?.until(request.for);
	const report = withGiven(runner.report(), driver?.report.any ? driver.report.report() : undefined);
	const displays = report.displays && pictures.size > 0
		? { displays: Object.fromEntries(Object.entries(report.displays).map(([part, display]) => [part, pictures.has(part) ? { ...display, pictures: pictures.get(part)! } : display])) }
		: {};
	return presses.length > 0 ? { ...report, ...displays, presses } : { ...report, ...displays };
}

/** How far ahead of a board alone what the request gives is set, in seconds (D210). */
const GIVEN_STRETCH = 0.01;

/**
 * A board's report with what the request gave it, said before its findings,
 * and its `notModelled` saying that it was given and not worked out (D210):
 * of a board alone and of a board in a world alike.
 */
export function withGiven(report: IBaseHalfBoardRunReport, given: IBaseHalfBoardRunGiven | undefined): IBaseHalfBoardRunReport {
	if (!given || Object.keys(given).length === 0) {
		return report;
	}
	const { findings, notModelled, ...rest } = report;
	return { ...rest, given, findings, notModelled: `${notModelled} ${BASEHALF_BOARD_RUN_NOT_MODELLED_GIVEN}` };
}
