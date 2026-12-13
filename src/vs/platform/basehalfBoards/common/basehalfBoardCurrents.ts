/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { baseHalfBoardBrownOut } from './basehalfBoardBrownOut.js';
import { BASEHALF_BOARD_BATTERY_SHARE, BASEHALF_BOARD_MILLIAMPERE_HOURS, baseHalfBoardBatteryShare, baseHalfBoardBatteryVolts } from './basehalfBoardBattery.js';
import { BASEHALF_BOARD_BRIDGE, BASEHALF_BOARD_MOSFET, BASEHALF_BOARD_SERVO_TURNING, BASEHALF_BOARD_STEPPER_WATTS, baseHalfBoardMotorFigures, baseHalfBoardPotentiometerHalves, baseHalfBoardServoFigures, baseHalfBoardStepperFigures } from './basehalfBoardActuators.js';
import { BASEHALF_BOARD_CHIP_SUPPLY, BaseHalfBoardChipKind, BaseHalfBoardModel, BaseHalfBoardPartFigures, BaseHalfBoardPinState, IBaseHalfBoardCircuit, IBaseHalfBoardCircuitPart, IBaseHalfBoardCircuitState, IBaseHalfBoardElectrical, baseHalfBoardBridgeChannels, baseHalfBoardContact, baseHalfBoardLoneNode, baseHalfBoardSupplyPins, baseHalfBoardSupplyVolts } from './basehalfBoardCircuit.js';
import { BASEHALF_BOARD_GROUND, BaseHalfBoardDcElement, BaseHalfBoardDcMode, BaseHalfBoardDcPlans, IBaseHalfBoardDcSolution, IBaseHalfBoardDcVolts, baseHalfBoardDcContradicted, baseHalfBoardDcLines, solveBaseHalfBoardDc, baseHalfBoardDcOver } from './basehalfBoardDc.js';
import { BASEHALF_BOARD_DIODE, baseHalfBoardDiodeCurve, baseHalfBoardSaturationCurve } from './basehalfBoardDiode.js';
import { IBaseHalfBoardCapacitor, IBaseHalfBoardCapacitorUnit, IBaseHalfBoardStateWays, IBaseHalfBoardStateWinding, baseHalfBoardCapacitorUnits, baseHalfBoardStateAfter, baseHalfBoardStateDriveExponentials, baseHalfBoardStateBound, baseHalfBoardStateCrossing, baseHalfBoardStateEnter, baseHalfBoardStateImpedance, baseHalfBoardStateIntegral, baseHalfBoardStateMean, baseHalfBoardStateShortest, baseHalfBoardStateMemberWeights, baseHalfBoardStateRest, baseHalfBoardStateSquare, baseHalfBoardStateWays } from './basehalfBoardCapacitors.js';
import { BASEHALF_BOARD_CHIP_RUN_VOLTS } from './basehalfBoardPower.js';
import { IBaseHalfBoardFreewheel, IBaseHalfBoardFreewheelCarrier, IBaseHalfBoardFreewheelWay, baseHalfBoardFreewheelAfter, baseHalfBoardFreewheelVolts, baseHalfBoardFreewheelWay } from './basehalfBoardWinding.js';
import { baseHalfBoardHeaterFigures, baseHalfBoardThermistorOhms } from './basehalfBoardHeat.js';
import { BaseHalfBoardMosfetHeat, IBaseHalfBoardMosfetFigures, IBaseHalfBoardMosfetMoment } from './basehalfBoardMosfetHeat.js';
import { BaseHalfBoardJunctions, IBaseHalfBoardJunctionFigures } from './basehalfBoardJunction.js';
import { BaseHalfBoardExponentialsBuilder, IBaseHalfBoardExponentials, baseHalfBoardConstant, baseHalfBoardExponentialsProduct } from './basehalfBoardExponentials.js';
import { BaseHalfBoardSurges, IBaseHalfBoardSurgePulse, IBaseHalfBoardSurgeRating, baseHalfBoardHalfSineSquare, baseHalfBoardIntegral } from './basehalfBoardSurge.js';
import { BaseHalfBoardCopperHold, IBaseHalfBoardCopperAt, baseHalfBoardCopperCarriesMore } from './basehalfBoardCopperCurrent.js';
import { BASEHALF_BOARD_AMBIENT, BASEHALF_BOARD_BUTTON_OHMS, BASEHALF_BOARD_CHIP_FIGURES, BASEHALF_BOARD_CHIP_VOLTS_UNKNOWN, BASEHALF_BOARD_LIGHT_AT, BASEHALF_BOARD_LIGHT_LIT, BASEHALF_BOARD_PACKAGE_NETWORK_THERMAL, BASEHALF_BOARD_PACKAGE_THERMAL, BASEHALF_BOARD_RESISTOR_AIR, BASEHALF_BOARD_RESISTOR_FILM, BASEHALF_BOARD_RESISTOR_NETWORKS, BASEHALF_BOARD_RESISTOR_WATTS, BASEHALF_BOARD_SMALL_PART_AMPS, BASEHALF_BOARD_SMALL_PART_OUTPUT_OHMS, IBaseHalfBoardChipFigures, baseHalfBoardAtSupply, baseHalfBoardGroupPins, baseHalfBoardGroupWords, baseHalfBoardLeastSupply, baseHalfBoardLightCurve, baseHalfBoardLightVolts, baseHalfBoardMostClock, baseHalfBoardOwnOhms, baseHalfBoardRegulatorWatts } from './basehalfBoardRatings.js';
import { baseHalfBoardSensorVolts } from './basehalfBoardSensors.js';

/**
 * The currents of a run (docs/specs/board-running.md, "The currents of a
 * run"): each state of the circuit the run passes through as the elements
 * of a solve at rest, worked out once; the most each part carried and when,
 * what each supply gives on average over the time spent in each state, the
 * lights that are lit by their current, and what is asked of a part beyond
 * its rating or is too little for it, with the plain fix. The runner tells
 * it each state as it reaches it, and asks it the voltages that the chip
 * measures and the lights that are lit.
 */

/** A resistance that stands for an open place and carries next to nothing: a gigaohm. */
const OPEN_OHMS = 1e9;

/** What the report says of a supply: the most it gave and when, its average, and how long a battery lasts at it. */
export interface IBaseHalfBoardRunSupplyCurrent {
	readonly amps: number;
	readonly at?: number;
	readonly average?: number;
	readonly hours?: number;
	/** A battery with a curve: what it holds at the end, in milliampere-hours, and its open-circuit voltage then (D243). */
	readonly charge?: number;
	readonly volts?: number;
	/** A supply with a `limitAmps`: the first moment it gave it, its voltage falling to what its load takes at that current (D244). */
	readonly limited?: number;
	/** Its most where it is a pulse its lead turned, with its width (D211). */
	readonly note?: string;
}

/** What the report says of a pin of a part that drives: the most it carried and when. */
export interface IBaseHalfBoardRunPinCurrent {
	readonly amps: number;
	readonly at?: number;
	readonly note?: string;
}

/** What the report says of a part: the most current it carried, when, and its power then where it heats. */
export interface IBaseHalfBoardRunPartCurrent {
	readonly amps: number;
	readonly watts?: number;
	/** The temperature of a MOSFET's junction in the state of its most heat (D191), or the hottest a regulator's junction was as it followed its heat over time (D241), in degrees Celsius. */
	readonly junction?: number;
	readonly at?: number;
	/** A diode's most mean current over a second of the run and the second it was in, where a winding's current went on through it (D211). */
	readonly mean?: { readonly amps: number; readonly from: number };
	readonly pins?: Readonly<Record<string, IBaseHalfBoardRunPinCurrent>>;
	readonly note?: string;
}

/**
 * The power of a part in a state at rest (docs/specs/board-running.md,
 * "Power in is power out", D197), in watts, from the voltages and currents of
 * its elements: what a supply gives from its cells or its source, what a
 * motor delivers to its shaft (less than 0 where its shaft drives it), and
 * what turns into heat and light in the part.
 */
export interface IBaseHalfBoardPartPower {
	readonly given: number;
	readonly delivered: number;
	readonly lost: number;
	/** What a capacitor or a winding takes into what it stores, its voltage times its current: less than 0 while it gives it back (D204, D206). */
	readonly stored?: number;
}

/** The currents of a run in its report: of its supplies and of its other parts, or a note of why they are not worked out. */
/**
 * The voltage of a net over a run (D247): `volts` where it stood at one
 * voltage, to three figures; otherwise its least and its most, each with the
 * time it first came to it.
 */
export interface IBaseHalfBoardRunNetVolts {
	readonly volts?: number;
	readonly least?: number;
	readonly leastAt?: number;
	readonly most?: number;
	readonly mostAt?: number;
}

export interface IBaseHalfBoardRunCurrents {
	readonly supplies?: Readonly<Record<string, IBaseHalfBoardRunSupplyCurrent>>;
	readonly parts?: Readonly<Record<string, IBaseHalfBoardRunPartCurrent>>;
	/** Each net a part's pin is on, by its name, that a source reached (D247). */
	readonly nets?: Readonly<Record<string, IBaseHalfBoardRunNetVolts>>;
	readonly note?: string;
}

/** What the currents of a state found, without its time, which the runner gives; with the pins it is at, none for a part. */
export interface IBaseHalfBoardCurrentsFinding {
	readonly kind: 'over rating' | 'conflict' | 'unsettled' | 'dim' | 'low supply';
	readonly where: string;
	readonly message: string;
	readonly pins: readonly string[];
	/** Of a state the run was in for a time, up to this moment, which nothing that changes at this moment takes back (D187). */
	readonly lasted?: boolean;
}

/**
 * A limit of a piece of a state or phase (D211): a sum of its voltages and
 * currents, its value at rest and its weight on each member's drive, which
 * keeps the element at `index` on its piece while it stays above `level`.
 */
interface IPieceLimit {
	readonly index: number;
	readonly rest: number;
	readonly weights: Float64Array;
	readonly level: number;
	/** A level crossed either way, as a light's 1 mA, rather than an end of a piece. */
	readonly either?: boolean;
}

/** What a state the run enters said, while the run does not know whether it lasts (D187). */
interface IHeld {
	readonly said: string[];
	readonly notes: string[];
	readonly pinNotes: (readonly [string, string])[];
}

/**
 * The value of a state by which the run gives a chip's system clock, after its name: `U1#hertz`, for a chip whose core's
 * current follows the clock its firmware sets (D208).
 */
export const BASEHALF_BOARD_CHIP_HERTZ = '#hertz';

/** How many states a run keeps the figures of; one beyond them is worked out again each time it is reached. */
const MOST_STATES = 100_000;
/** A figure is over its rating by more than this share of it, which is no rounding. */
const OVER = 1 + 1e-9;

/**
 * What an element of a solve stands for: a part, and for some a pin of it.
 * The roles after `pull-up` are the actuators' and the parts a world senses
 * (docs/specs/world-running.md, "Actuators on a board"): a motor's winding
 * and its turning, a switch of a bridge, what a stepper or a servo draws, a
 * MOSFET that conducts, a half of a potentiometer, and a closed contact of
 * an encoder; and the parts of heat ("Heat"): a heater and a thermistor.
 */
interface ITag {
	readonly part: string;
	readonly pin?: string;
	readonly role: 'supply' | 'regulator' | 'resistor' | 'light' | 'button' | 'own' | 'core' | 'high' | 'low' | 'pull-up' | 'pull-down' | 'motor' | 'bridge' | 'draw' | 'mosfet' | 'body' | 'potentiometer' | 'contact' | 'heater' | 'thermistor' | 'diode' | 'sensor' | 'capacitor' | 'inductor';
}


/** A curve of a light, a diode, or a switch: the points of its straight pieces, each a voltage and a current. */
type BaseHalfBoardCurve = readonly (readonly [number, number])[];

/** The actuators and the sensed parts of a board, as the currents take them, each with its figures. */
interface IActuated {
	readonly motors: readonly { readonly part: IBaseHalfBoardCircuitPart; readonly ohms: number; readonly henries: number }[];
	/** A bipolar bridge's switches are curves, its source's and its sink's, with its clamp diode across each switch that drives (D235). */
	readonly bridges: readonly { readonly part: IBaseHalfBoardCircuitPart; readonly ohms: number; readonly amps: number | undefined; readonly bipolar?: { readonly source: BaseHalfBoardCurve; readonly sink: BaseHalfBoardCurve; readonly clamp: BaseHalfBoardCurve } }[];
	/** A part that draws what it draws from its supply, as a resistance that draws it at the supply that holds it. */
	readonly draws: readonly { readonly part: IBaseHalfBoardCircuitPart; readonly supply: 'VM' | 'VCC'; readonly ohms: number }[];
	/**
	 * A stepper's driver (D238): a resistance that takes at the voltage of
	 * the supply that holds its `VM` the power its coils take, that of its
	 * coils' current at rest unless the run gives it.
	 */
	readonly steppers: readonly { readonly part: IBaseHalfBoardCircuitPart; readonly volts: number; readonly watts: number }[];
	/** A servo: its motor's winding, which its own bridge drives from its VCC, and what its electronics draw at rest (D236). */
	readonly servos: readonly { readonly part: IBaseHalfBoardCircuitPart; readonly ohms: number; readonly idleOhms: number }[];
	readonly mosfets: readonly { readonly part: IBaseHalfBoardCircuitPart; readonly volts: number; readonly ohms: number; readonly amps: number | undefined; readonly pulse: number | undefined; readonly pulseSeconds: number | undefined }[];
	readonly potentiometers: readonly { readonly part: IBaseHalfBoardCircuitPart; readonly ohms: number }[];
	/** The analog sensors (D195), each with the supply its net is held at, by which an output that is a share of its supply gives its voltage. */
	readonly sensors: readonly { readonly part: IBaseHalfBoardCircuitPart; readonly model: Extract<BaseHalfBoardModel, { is: 'sensor' }>; readonly supply: number }[];
	readonly encoders: readonly IBaseHalfBoardCircuitPart[];
	/** A heater, with its ohms and its rating where it has one; a thermistor, whose ohms follow its body (docs/specs/world-running.md, "Heat"). */
	readonly heaters: readonly { readonly part: IBaseHalfBoardCircuitPart; readonly ohms: number; readonly rating: number | undefined }[];
	readonly thermistors: readonly { readonly part: IBaseHalfBoardCircuitPart; readonly ohms: number }[];
}

/** A part whose pins drive: the microcontroller, or a clock, a reset, logic, a part on the I2C bus, or a flash. */
interface IDriver {
	readonly part: IBaseHalfBoardCircuitPart;
	/** The pin its pins drive from: `VCC`, or an RP2040's `IOVDD` (D208). */
	readonly vcc: string;
	/** The chip's kind for a microcontroller, with its figures; nothing for a small part. */
	readonly chip?: { readonly kind: BaseHalfBoardChipKind; readonly figures: IBaseHalfBoardChipFigures };
	/** The resistance its own current is drawn through, between its `VCC` and its `GND`: none for a chip whose own current is all its core's. */
	readonly ownOhms: number;
	readonly outputOhms: number;
	/** The voltage of the supply that holds its `VCC`, at which its figures are taken. */
	readonly nominal: number;
	/** A part of registers's battery (D213): its pin, and the resistance its current on it is drawn through, to its `GND`. */
	readonly battery?: { readonly pin: string; readonly ohms: number };
}

/** A part of registers or a display, whose power its levels give it (D207), from its supply or its battery (D213). */
function isBusPart(part: IBaseHalfBoardCircuitPart): boolean {
	return part.model.is === 'i2c' || part.model.is === 'spi' || part.model.is === 'ssd1306' || part.model.is === 'flash';
}

/** The battery of a part of registers, and the pins it drives, where its model gives them (D213). */
function registersOf(part: IBaseHalfBoardCircuitPart): { readonly battery?: { readonly pin: string; readonly amps: number }; readonly outputs: boolean } {
	const map = part.model.is === 'i2c' || part.model.is === 'spi' ? part.model.map : undefined;
	return { ...map?.battery ? { battery: map.battery } : {}, outputs: (map?.outputs?.size ?? 0) > 0 };
}

/** A state as the run keeps it: what each supply gave, the voltages the run asks of it, and the lights its currents light. Nothing for a state that is not worked out. */
interface IState {
	readonly supplies: readonly number[] | undefined;
	readonly volts: IBaseHalfBoardDcVolts;
	readonly lit: ReadonlySet<string>;
	/** Each motor that carries a current: the voltage across it, from its pin 1 to its pin 2, and the current it carries that way. */
	readonly motors?: ReadonlyMap<string, { readonly volts: number; readonly amps: number }>;
	/** Each heater's power, in watts, which heats its body for the time the run is in the state. */
	readonly heaters?: ReadonlyMap<string, number>;
	/** The elements of a state that is worked out, with its structure, their currents at rest and their pieces; whether two drivers fight over a level in it; and the MOSFETs that conduct in it. */
	readonly placed?: readonly IPlaced[];
	readonly structure?: IStructure;
	readonly amps?: readonly number[];
	readonly modes?: readonly BaseHalfBoardDcMode[];
	/** For each regulator, whether its input and its ground are reached in its solve (D211). */
	readonly usable?: readonly boolean[];
	readonly fought?: boolean;
	readonly conducting?: ReadonlySet<string>;
	/**
	 * Its capacitors and windings, where the board has them (D204, D206): their
	 * ways in it, the state at rest, each winding's element, and the way each
	 * winding whose way is open goes on through its diodes, where one does.
	 */
	readonly dynamics?: IDynamics;
	/** Its solve, by which a sample-and-hold joined to one of its nodes is carried with its members (D246). */
	readonly solution?: IBaseHalfBoardDcSolution;
	/** What each stepper and servo draws in it. */
	readonly drawn?: ReadonlyMap<string, number>;
	/** Each regulator that its enable holds off in it, with its enable's pin and voltage over its ground, and the voltage from which it gives (D187). */
	readonly enableOff?: ReadonlyMap<string, IEnableOff>;
	/** What each MOSFET does in it, whose heat is followed from state to state (D191). */
	readonly mosfets?: readonly IBaseHalfBoardMosfetMoment[];
}

/** The capacitors and windings of a state (D204, D206). */
interface IDynamics {
	readonly ways: IBaseHalfBoardStateWays;
	/** Each unit's voltage and each winding's current at rest. */
	readonly rest: Float64Array;
	readonly windings: readonly IBaseHalfBoardStateWinding[];
	/** For each winding whose way is open, the ways its current goes on through, where diodes carry it (D195, D206). */
	readonly freewheels: readonly (IBaseHalfBoardFreewheel | undefined)[];
}

interface IEnableOff {
	readonly pin: string;
	readonly volts: number | undefined;
	readonly from: number;
}

/** An element of a state's solve, with what it stands for. */
interface IPlaced {
	readonly element: BaseHalfBoardDcElement;
	readonly tag: ITag;
}

/**
 * A state's structure (D192): what it is, as a text of the state and what
 * decides its elements beside it; its elements as they were first worked
 * out, the places of its motors' among them, whose voltage of their turning
 * is the one thing that differs when it is worked out again for another
 * speed of its motors; and the plan of what a record of it takes.
 */
interface IStructure {
	readonly key: string;
	readonly placed: readonly IPlaced[];
	readonly motors: readonly number[];
	record?: IRecordPlan;
}

/**
 * What a record of a state takes of its elements, laid out once for its
 * structure, and the places a record writes what it carries into (D192).
 */
interface IRecordPlan {
	/** The parts that carry, by their places. */
	readonly parts: readonly string[];
	/** For each element: its part's place, its pin's place among `pins`, its supply's place among the supplies, and its driver's among the drivers; -1 for none. */
	readonly partOf: Int32Array;
	readonly pinOf: Int32Array;
	readonly supplyOf: Int32Array;
	readonly driverOf: Int32Array;
	/** For each element of a bridge: whether it is a switch from the bridge's VM. */
	readonly fromVm: Uint8Array;
	/** The pins that carry, in the order of the elements: each with its part, as `PART.PIN`, and the key of its note. */
	readonly pins: readonly { readonly part: string; readonly pin: string; readonly where: string; readonly note: string }[];
	/** Whether each driver has elements in the state, and the places of the drivers and of the supplies among the parts. */
	readonly drives: Uint8Array;
	readonly driverSlots: Int32Array;
	readonly supplySlots: Int32Array;
	/** The pins of each driver and of each bridge, by their places among `pins`, in their order. */
	readonly pinsOf: readonly (readonly number[])[];
	readonly bridgePins: readonly (readonly number[])[];
	/** The diodes' elements; and for each driver, each group of its pins whose currents its data sheet sums, with whether each element sinks. */
	readonly diodes: readonly number[];
	/** Each MOSFET's place among the parts, its channel's element while it conducts (-1 while it does not), and its body diode's (D211). */
	readonly mosfetSlots: readonly number[];
	readonly mosfetElements: readonly { readonly part: string; readonly channel: number; readonly body: number }[];
	readonly groups: readonly (readonly (readonly { readonly index: number; readonly sinks: boolean }[])[])[];
	/** Each element's part's figures, and the key of its being over its rating. */
	readonly figures: readonly (BaseHalfBoardPartFigures | undefined)[];
	readonly overs: readonly string[];
	/** What the last record carried: each part's current and power and whether it carries, each pin's current, each driver's sums at its VCC and its GND, and each supply's current. */
	readonly amps: Float64Array;
	readonly watts: (number | undefined)[];
	readonly set: Uint8Array;
	readonly pinAmps: Float64Array;
	readonly vcc: Float64Array;
	readonly gnd: Float64Array;
	readonly supplied: Float64Array;
	/** The most of each part and each pin so far, as the run keeps them, found once for each place. */
	readonly mosts: (IMost | undefined)[];
	readonly pinMosts: (IMost | undefined)[];
	/** Where its currents go into the nets, for the hold of each net's copper (D191), laid out at its first record. */
	copper?: ICopperPlan;
}

/** How an element's current goes into its ends, for the hold of the copper (D191): from its first end to its second, as a resistor's and a light's; out of its first, as a source's; and a regulator's, out at its output and in at its input, with its own current from its input to its ground. */
const enum CopperWay {
	None,
	Through,
	Source,
	Regulator
}

/**
 * Where a record's currents go into the nets, for the hold of each net's
 * copper at its pins (D191), laid out once for a state's structure as the
 * rest of its record is (D192): each part's pin on a net that a current of
 * its elements goes into or out of, the places of each element's ends among
 * them, and the nets. A record adds each element's current into its ends in
 * the order of the elements, and tells the hold each net in the order the
 * record first reached it, with its pins in that order.
 */
interface ICopperPlan {
	/** For each element, how its current goes into its ends; and the places of its first, second, and third end among `pins`, three to an element, -1 for an end on the node every voltage of the solve is from, on a pin of its own, or none. */
	readonly ways: Uint8Array;
	readonly ends: Int32Array;
	/** Each part's pin on a net: as the hold is told it, with what the last record carried into it; the most it carried so far, as the hold keeps it; and its net's place. */
	readonly pins: readonly { readonly told: { readonly part: string; readonly pin: string; amps: number }; readonly most: { most: number }; readonly net: number }[];
	/** The nets by their places, and whether each was found, after which nothing more of it is held. */
	readonly nets: readonly string[];
	readonly found: Uint8Array;
	/** What a record carries into each pin, whether it reached the pin, and the order in which it reached the pins and the nets. */
	readonly sums: Float64Array;
	readonly reached: Uint8Array;
	readonly order: Int32Array;
	readonly netReached: Uint8Array;
	readonly netOrder: Int32Array;
	/** The pins of each net that a record reached, by their places, in that order. */
	readonly byNet: number[][];
}

/**
 * Adds what an end of an element carries into its pin at a record (D191):
 * nothing for an end without a pin or without a current; the first add of
 * the record sets the pin's sum, and each after it adds to it. Answers how
 * many pins the record has reached.
 */
function copperPut(plan: ICopperPlan, slot: number, amps: number, count: number): number {
	if (slot < 0 || amps === 0) {
		return count;
	}
	if (plan.reached[slot]) {
		plan.sums[slot] += amps;
		return count;
	}
	plan.reached[slot] = 1;
	plan.sums[slot] = amps;
	plan.order[count] = slot;
	return count + 1;
}

/** The most a part or a pin carried, with its power then, and the time of the state. */
interface IMost {
	amps: number;
	watts: number | undefined;
	at: number | undefined;
}

/** Whether two numbers are written alike, as `${value}` writes them: 0 and -0 alike, and NaN as NaN (D192). */
function writtenAlike(one: number, other: number): boolean {
	return one === other || (one !== one && other !== other);
}

/** Whether a current is more than another by more than its last digits: two states that carry one current do not take each other's place. */
function more(amps: number, than: number): boolean {
	return amps > than + Math.abs(than) * 1e-9 + 1e-15;
}

/** A figure to three figures. */
function figure(value: number): number {
	return value === 0 ? 0 : Number(value.toPrecision(3));
}

function ampsText(value: number): string {
	return Math.abs(value) >= 1 ? `${figure(value)} A` : `${figure(value * 1000)} mA`;
}

function wattsText(value: number): string {
	return Math.abs(value) >= 0.1 ? `${figure(value)} W` : `${figure(value * 1000)} mW`;
}

function voltsText(value: number): string {
	return `${figure(value)} V`;
}

/** Capacitance, in microfarads or nanofarads. */
function faradsText(value: number): string {
	return value >= 1e-6 ? `${figure(value * 1e6)} \u00b5F` : `${figure(value * 1e9)} nF`;
}

/** The most capacitance a USB-C sink may show on its VBUS at its connector, in farads (D211): C(SNK) of TI's SLLSEW6C, section 6.5. */
const BASEHALF_BOARD_USB_SINK_FARADS = 10e-6;

/** A time as short as a pulse's: in microseconds below a millisecond, and in milliseconds below a second. */
function microseconds(value: number): string {
	return value >= 1 ? `${figure(value)} s` : value >= 1e-3 ? `${figure(value * 1000)} ms` : `${figure(value * 1e6)} \u00b5s`;
}

/** An energy in joules, as small as a winding's: in microjoules or millijoules below a joule. */
function joulesText(value: number): string {
	return Math.abs(value) >= 1 ? `${figure(value)} J` : Math.abs(value) >= 1e-3 ? `${figure(value * 1000)} mJ` : `${figure(value * 1e6)} \u00b5J`;
}

/** A winding's current at or below which its way opening carries nothing worth saying, in amperes (D211). */
const BASEHALF_BOARD_WINDING_NONE = 1e-6;

/** An I2t, the integral of a current's square, in A^2 s. */
function squareText(value: number): string {
	return `${figure(value)} A\u00b2s`;
}

/** What is said of a diode's largest pulse held by its I2t that kept within it (D240). */
function surgeNote(pulse: IBaseHalfBoardSurgePulse, rating: IBaseHalfBoardSurgeRating): string {
	const over = pulse.to - pulse.from;
	return `Its largest pulse, from ${seconds(pulse.from)} s, took ${squareText(pulse.square)} over ${over < rating.width * (1 - 1e-9) ? `the ${microseconds(over)} the run held it` : `its ${microseconds(rating.width)}`} (${ampsText(pulse.peak)} at its peak), and made its junction at most ${figure(pulse.hottest * 100)}% as hot as its surge's half sine of ${squareText(rating.square)} does.`;
}

/** A voltage that may be small, as a drop: in millivolts below a tenth of a volt. */
function dropText(value: number): string {
	return Math.abs(value) >= 0.1 || value === 0 ? voltsText(value) : `${figure(value * 1000)} mV`;
}

/** A temperature in degrees Celsius. */
function celsius(value: number): string {
	return `${figure(value)} \u00b0C`;
}

/** A resistance rounded up to two figures, as a fix says it: "at least". */
function upToTwoFigures(value: number): number {
	if (!(value > 0)) {
		return 0;
	}
	const step = 10 ** (Math.floor(Math.log10(value)) - 1);
	return Number((Math.ceil(value / step - 1e-9) * step).toPrecision(2));
}

/** A number rounded down to so many figures, as a fix says it of what is the most: "or less". */
function downTo(value: number, figures: number): number {
	if (!(value > 0)) {
		return 0;
	}
	const step = 10 ** (Math.floor(Math.log10(value)) - figures + 1);
	return Number((Math.floor(value / step + 1e-9) * step).toPrecision(figures));
}

/** A number rounded up to three figures, as a fix says it of what is the least: "or more". */
function upToThreeFigures(value: number): number {
	const step = 10 ** (Math.floor(Math.log10(value)) - 2);
	return Number((Math.ceil(value / step - 1e-9) * step).toPrecision(3));
}

/** A clock in megahertz. */
function megahertz(hertz: number): string {
	return `${Number((hertz / 1e6).toPrecision(6))} MHz`;
}

/** Each member's drive in a state as a sum of exponentials, and each part's heat by them, kept as they are worked out (D256). */
interface IDrives {
	readonly drives: readonly (IBaseHalfBoardExponentials | undefined)[];
	readonly watts: Map<string, IBaseHalfBoardExponentials | null>;
}

/** A list of names in words: "R3", "R3 and R5", "R3, R5, and R6". */
function listed(names: readonly string[]): string {
	return names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

function seconds(value: number): number {
	return Math.round(value * 1e6) / 1e6;
}

export class BaseHalfBoardCurrents {

	/** Whether the currents are worked out at all: not for a board with a resistor whose ohms are not known. */
	readonly worked: boolean;
	/** The elements every state has, each with what it stands for, and the drivers, the buttons, and the supplies. */
	private readonly fixed: { readonly element: BaseHalfBoardDcElement; readonly tag: ITag }[] = [];
	private readonly drivers: IDriver[] = [];
	/** For each driver that is a microcontroller: its supply's nodes, its other pins with their nodes, the least supply its clock needs, and its recommended current of a pin (D192). */
	private readonly chips: ({ readonly vcc: string; readonly gnd: string; readonly pins: readonly (readonly [string, string])[]; readonly least: number | undefined; readonly recommended: number; readonly low: string } | undefined)[] = [];
	private readonly buttons: IBaseHalfBoardCircuitPart[] = [];
	private readonly supplies: IBaseHalfBoardCircuitPart[] = [];
	/** The parts whose pins drive beside the microcontroller, in the order of the file: whose outputs are a state's. */
	private readonly others: IBaseHalfBoardCircuitPart[] = [];
	/** For each node, the pins of parts with a model on it, as `PART.PIN`. */
	private readonly onNode = new Map<string, string[]>();

	private readonly states = new Map<string, IState>();
	private key: string | undefined;
	/**
	 * The values of the parts whose figures change with time, as a motor's
	 * turning, in their order: a state of a board that has them is worked out
	 * anew whenever one of them changes as its text would, and kept only while
	 * they stay as they are. They are kept as numbers, which are compared
	 * without being written (D192).
	 */
	private readonly values: number[] = [];
	private readonly withValues = new Map<string, IState>();
	/**
	 * The values among them that are not a motor's turning, and the same
	 * written as one text: a state worked out again for another speed of its
	 * motors has the structure of equations it had, whose plan its solve
	 * takes again (D192).
	 */
	private readonly slowValues: number[] = [];
	private slow = '';
	private readonly plans = new BaseHalfBoardDcPlans();
	/** The structures of the states worked out, by their keys (D192). */
	private readonly structures = new Map<string, IStructure>();
	/** The motors, by their parts' names. */
	private readonly motorNames: ReadonlySet<string>;
	private readonly actuated: IActuated;
	private current: IState | undefined;
	private since = 0;
	/** What each supply gave over the time of the states that are worked out, and that time, and the time of those that are not. */
	private readonly charge: number[];
	/**
	 * The batteries with a curve (D243): the place of each among the supplies,
	 * its curve, what it had given from full at the start in milliampere-hours,
	 * the voltage of its highest pin over its 0 V, and its share of its full
	 * voltage at the start.
	 */
	private readonly cells: { readonly index: number; readonly part: string; readonly curve: readonly (readonly [number, number])[]; readonly given: number; readonly highest: number; readonly start: number }[] = [];
	private workedTime = 0;
	private unworkedTime = 0;
	/** The pieces of the last solve, for the elements every state has: the guess the next begins with. */
	private guess: BaseHalfBoardDcMode[] | undefined;
	/** How many states were worked out: each once, while there is room to keep it. */
	private workedStates = 0;

	private readonly most = new Map<string, IMost>();
	private readonly pinsMost = new Map<string, Map<string, IMost>>();
	private readonly notes = new Map<string, string[]>();
	private readonly pinNotes = new Map<string, Map<string, string>>();
	/** The places already found or said, so that a part is found and said once. */
	private readonly said = new Set<string>();
	/**
	 * What the state the run enters says while the run does not know whether
	 * it lasts, and the same while that state is worked out: a state that a
	 * change of power at the same moment ends lasted no time, and what it said
	 * is taken back (D187).
	 */
	private holding: IHeld | undefined;
	private saying: IHeld | undefined;
	/** The spans in which each regulator's enable held it off, with what its enable was at the first, by its part (D187). */
	private readonly heldOff = new Map<string, { readonly why: IEnableOff; readonly since: number; readonly spans: [number, number | undefined][] }>();

	/** The temperature of the air around the board, in degrees Celsius, at which a regulator's heat is rated. */
	private readonly ambient: number;

	/** Each diode's rated current and most voltage backward, by its part (D187), and the most it takes in a pulse, with its width (D206). */
	private readonly diodes = new Map<string, { readonly amps: number | undefined; readonly reverseVolts: number | undefined; readonly surge: number | undefined; readonly surgeSeconds: number | undefined }>();
	/** The capacitors that give a ripple current: each with its unit and its share of the unit's current (D206). */
	private readonly rippled: { readonly part: string; readonly ripple: number; readonly unit: number; readonly share: number }[] = [];
	/** The parts whose input is held to the most voltage it takes, a regulator's `VIN` and a driver's `VM` (D187). */
	private readonly inputs: { readonly part: IBaseHalfBoardCircuitPart; readonly input: 'VIN' | 'VM'; readonly most: number; readonly fix: string }[] = [];
	/** The moment the windings were last followed to: what they carried is summed to it (D187). */
	private windingAt = 0;
	/** What each actuator carried over the run, in ampere-seconds, by which a stretch's mean current is worked out: a winding's, and what a stepper or a servo draws. */
	private readonly partCharge = new Map<string, number>();
	/** What each winding carried since its motor was last followed, in ampere-seconds, and from when: its mean current turns the motor (D187). */
	private readonly windingSum = new Map<string, number>();
	private sumFrom = 0;
	/**
	 * What each part that carries carried over the time of the states that are
	 * worked out, in ampere-seconds, and that time, by which the schematic
	 * reads a part's mean current over a frame, as a meter reads it (D194).
	 * Each stretch is taken at its parts' mean over it, by the state's own
	 * exponential where capacitors and windings move its currents, with its
	 * sign, so that the meter reads the size of what a part carried over the
	 * frame, however often it is asked (D248).
	 */
	private readonly carried = new Map<string, number>();
	private carriedTime = 0;
	/** What each part carries from `carriedAt` on, where capacitors and windings move nothing of it: nothing while the state the run is in is not worked out. */
	private carrying: ReadonlyMap<string, number> | undefined;
	private carriedAt = 0;
	/** Whether the charges are asked for: from the first time they are, they are added up; a run that no view watches costs nothing for them. */
	private carriedAsked = false;
	/** The pins of the chip, as the states the run entered had them; those that were an output in one; and the MOSFETs that conducted in one (D190). */
	private chipPins: readonly string[] | undefined;
	private readonly drove = new Set<string>();
	private readonly everConducted = new Set<string>();
	/** The heat of the MOSFETs, from state to state: their conduction and their switching, held to their junctions (D191). */
	private readonly mosfetHeat: BaseHalfBoardMosfetHeat | undefined;
	/** The copper of each net held at each of its pins to the most current the pin puts into it or takes from it (D191). */
	private readonly copperHold: BaseHalfBoardCopperHold | undefined;
	/** The pin of each part on each net, as a finding names it, by the part and the net. */
	private readonly pinOn = new Map<string, string>();
	/**
	 * The most current each part's pin on a net carried so far, as the hold of
	 * the copper keeps it, by `NET|PART`, and the nets it found: a moment at
	 * which no pin of a net carries more than it did, or of a net found, tells
	 * the hold nothing, as the hold would take nothing of it (D191).
	 */
	private readonly copperMost = new Map<string, { most: number }>();
	private readonly copperFound = new Set<string>();
	/**
	 * The board's capacitors, the units they are carried in, and its windings,
	 * a motor's or an inductor's, in the order of the file; the state of each
	 * at `statesAt`, the start of the state the run is in or of the run, from
	 * which they are carried: each unit's voltage, then each winding's
	 * current; and their ways in each plan of a solve, worked out once (D204,
	 * D206). Each holds nothing at the start.
	 */
	private readonly capacitors: IBaseHalfBoardCapacitor[] = [];
	private readonly units: readonly IBaseHalfBoardCapacitorUnit[];
	private readonly windingParts: { readonly part: IBaseHalfBoardCircuitPart; readonly role: 'motor' | 'inductor' | 'supply'; readonly pin?: string; readonly ohms: number; readonly henries: number; readonly freewheels: boolean }[] = [];
	private readonly stateFrom: Float64Array;
	private statesAt = 0;
	private readonly waysByPlan = new WeakMap<object, IBaseHalfBoardStateWays>();
	/** The windings of each structure, by their elements. */
	private readonly windingsByStructure = new WeakMap<IStructure, readonly IBaseHalfBoardStateWinding[]>();
	/** The element of each capacitor's leakage, by its part, in each structure. */
	private readonly leaks = new WeakMap<IStructure, ReadonlyMap<string, number>>();
	/** The state worked out last: for the state and the time it was worked out for, each member and its drive. */
	private carriedBy: { state: IState; at: number; x: Float64Array; drive: Float64Array } | undefined;
	/**
	 * The ripple of each capacitor that gives one (D206): the integral of its
	 * current's square over the whole second the run is in, summed from that
	 * second's start to `rippleAt`.
	 */
	private readonly rippleSums = new Map<string, number>();
	private rippleAt = 0;
	/** The moment each diode's or MOSFET's current rose above its own `amps` and has stayed above it, for the width of its pulse (D206). */
	private readonly pulseSince = new Map<string, number>();
	/**
	 * The diodes that carry a winding's current on its way (D211): what each
	 * carried in the second the run is in, by which its mean over each second
	 * is held to its `amps`, and the most of that mean with its second.
	 */
	private readonly diodeMeans = new Map<string, { sum: number; most: { readonly amps: number; readonly from: number } | undefined }>();
	/** The diodes whose surge current is given with its width, held by the I2t of each pulse (D240). */
	private readonly surges: BaseHalfBoardSurges;
	/** The regulators whose junction follows their heat over time by their package's network (D241). */
	private readonly junctions: BaseHalfBoardJunctions;
	/** The chip resistors whose film follows their heat over time by their size's curve of a single pulse (D242). */
	private readonly films: BaseHalfBoardJunctions;
	/** Whether a member's drive moves each resistor, by the ways of a state, which are worked out once for each plan (D256). */
	private readonly resistorsMoved = new WeakMap<IBaseHalfBoardStateWays, Map<string, boolean>>();
	/** The drives of the state the run is in as sums of exponentials, for the state and where it began (D256). */
	private drivesKept: { readonly state: IState; readonly at: number; readonly from: Float64Array; readonly kept: IDrives | undefined } | undefined;
	/** Where each resistor and regulator is among a state's elements. */
	private readonly indices = new WeakMap<IState, Map<string, number>>();

	constructor(
		private readonly circuit: IBaseHalfBoardCircuit,
		private readonly electrical: IBaseHalfBoardElectrical,
		/**
		 * The microcontroller; the clocks whose edges change no current; the air around the board, 25 degrees Celsius unless
		 * given; and the copper of the board's nets at their pins, by which each net's copper is held to its current (D191).
		 * Whether the chip has power is a state's (D187).
		 */
		private readonly setup: { readonly chip: IBaseHalfBoardCircuitPart | undefined; readonly quiet: ReadonlySet<string>; readonly ambient?: number; readonly copper?: IBaseHalfBoardCopperAt }
	) {
		this.ambient = setup.ambient ?? BASEHALF_BOARD_AMBIENT;
		this.worked = electrical.unknown.length === 0;
		const nodeOf = (part: IBaseHalfBoardCircuitPart, pin: string) => part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
		const actuated: { [K in keyof IActuated]: IActuated[K][number][] } = { motors: [], bridges: [], draws: [], steppers: [], servos: [], mosfets: [], potentiometers: [], sensors: [], encoders: [], heaters: [], thermistors: [] };
		this.actuated = actuated;
		const surgeRatings = new Map<string, IBaseHalfBoardSurgeRating>();
		for (const part of circuit.parts) {
			for (const [pin, node] of part.nodes) {
				this.onNode.set(node, [...this.onNode.get(node) ?? [], `${part.name}.${pin}`]);
			}
			const model = part.model;
			const figures = electrical.parts.get(part.name);
			switch (model.is) {
				// The actuators and the parts a world senses (docs/specs/world-running.md, "Actuators on a board").
				case 'motor': {
					const motor = baseHalfBoardMotorFigures(model);
					actuated.motors.push({ part, ohms: motor.ohms, henries: motor.henries });
					this.windingParts.push({ part, role: 'motor', ohms: motor.ohms, henries: motor.henries, freewheels: false });
					break;
				}
				case 'bridge':
					// Its switches are a typical bridge's where its part gives none; its ratings are its own, or none (D196).
					// A bipolar bridge's switches drop what its data sheet says, along a junction's curve and a resistance (D235).
					actuated.bridges.push({
						part, ohms: model.ohms ?? BASEHALF_BOARD_BRIDGE.ohms, amps: model.amps,
						...model.source && model.sink ? {
							bipolar: {
								source: baseHalfBoardSaturationCurve(model.source), sink: baseHalfBoardSaturationCurve(model.sink),
								clamp: baseHalfBoardDiodeCurve(model.diodeVolts ?? BASEHALF_BOARD_BRIDGE.diodeVolts, model.diodeAmps ?? BASEHALF_BOARD_BRIDGE.diodeAmps)
							}
						} : {}
					});
					// What its outputs do is a state's.
					this.others.push(part);
					if (model.inputVolts !== undefined) {
						this.inputs.push({ part, input: 'VM', most: model.inputVolts, fix: 'A motor driver made for that supply, with its "inputVolts" from its data sheet, or a lower supply keeps it in its rating.' });
					}
					break;
				case 'diode': {
					// A diode is a curve, as a light is, from its forward voltage at its rated current (D187).
					// Its curve is its own forward voltage at its current, or a typical rectifier's; its ratings are its own, or none (D196).
					this.diodes.set(part.name, { amps: model.amps, reverseVolts: model.reverseVolts, surge: model.surge, surgeSeconds: model.surgeSeconds });
					// Its surge current with its width is the I2t of a single half sine of that width, by which a pulse is held (D240).
					if (model.surge !== undefined && model.surgeSeconds !== undefined) {
						surgeRatings.set(part.name, { square: baseHalfBoardHalfSineSquare(model.surge, model.surgeSeconds), width: model.surgeSeconds });
					}
					this.fixed.push({ element: { is: 'light', a: nodeOf(part, 'A'), k: nodeOf(part, 'K'), curve: baseHalfBoardDiodeCurve(model.volts ?? BASEHALF_BOARD_DIODE.volts, model.amps ?? BASEHALF_BOARD_DIODE.amps) }, tag: { part: part.name, role: 'diode' } });
					break;
				}
				case 'stepper':
				case 'servo': {
					if (model.is === 'stepper' && model.inputVolts !== undefined) {
						this.inputs.push({ part, input: 'VM', most: model.inputVolts, fix: 'A step driver made for that supply, with its "inputVolts" from its data sheet, or a lower supply keeps it in its rating.' });
					}
					if (model.is === 'servo') {
						// Its motor behind its own bridge, and its electronics at rest by its supply's voltage (D236).
						const figures = baseHalfBoardServoFigures(model);
						actuated.servos.push({ part, ohms: figures.ohms, idleOhms: (baseHalfBoardSupplyVolts(circuit, nodeOf(part, 'VCC')) ?? BASEHALF_BOARD_CHIP_VOLTS_UNKNOWN) / figures.idle });
						break;
					}
					if (model.is === 'stepper') {
						const figures = baseHalfBoardStepperFigures(model);
						actuated.steppers.push({ part, volts: baseHalfBoardSupplyVolts(circuit, nodeOf(part, 'VM')) ?? BASEHALF_BOARD_CHIP_VOLTS_UNKNOWN, watts: figures.limit * figures.limit * figures.ohms });
					}
					break;
				}
				case 'mosfet':
					actuated.mosfets.push({ part, volts: model.volts ?? BASEHALF_BOARD_MOSFET.volts, ohms: model.ohms ?? BASEHALF_BOARD_MOSFET.ohms, amps: model.amps, pulse: model.pulse, pulseSeconds: model.pulseSeconds });
					// Its body diode, from its source to its drain, on or off, by its own drop at a current or a typical small MOSFET's (D211).
					this.fixed.push({ element: { is: 'light', a: nodeOf(part, 'S'), k: nodeOf(part, 'D'), curve: baseHalfBoardDiodeCurve(model.diodeVolts ?? BASEHALF_BOARD_MOSFET.diodeVolts, model.diodeAmps ?? BASEHALF_BOARD_MOSFET.diodeAmps) }, tag: { part: part.name, role: 'body' } });
					break;
				case 'potentiometer':
					if (figures?.is === 'potentiometer') {
						actuated.potentiometers.push({ part, ohms: figures.ohms });
					}
					break;
				case 'encoder':
					actuated.encoders.push(part);
					break;
				case 'sensor': {
					// It draws its current from its VCC while it has power, and each output is a voltage over its ground (D195).
					const supply = baseHalfBoardSupplyVolts(circuit, nodeOf(part, 'VCC')) ?? BASEHALF_BOARD_CHIP_VOLTS_UNKNOWN;
					actuated.sensors.push({ part, model, supply });
					actuated.draws.push({ part, supply: 'VCC', ohms: supply / model.amps });
					break;
				}
				// The parts of heat (docs/specs/world-running.md, "Heat"): a heater is its resistance, and a thermistor the one its
				// body's temperature gives it, which the actuators keep as a variable of the state.
				case 'heater': {
					const heater = baseHalfBoardHeaterFigures(model);
					actuated.heaters.push({ part, ...heater });
					if (heater.rating === undefined) {
						this.notes.set(part.name, ['Its rating is not known, so it is held to none: give the "watts" it is made for, or the "volts" beside its "ohms".']);
					}
					break;
				}
				case 'thermistor':
					// Its resistance in the air of the run, where nothing gives the state its own.
					actuated.thermistors.push({ part, ohms: baseHalfBoardThermistorOhms(model, setup.ambient ?? BASEHALF_BOARD_AMBIENT) });
					break;
				case 'supply': {
					this.supplies.push(part);
					const ohms = figures?.is === 'supply' ? figures.ohms : 0;
					const henries = figures?.is === 'supply' ? figures.henries ?? 0 : 0;
					// Each pin over the supply's own pin at 0 V, its lowest, and over no other ground (D234): a current it gives comes back
					// to it, and to no other supply but through what joins the two.
					const [zero, zeroVolts] = [...model.volts].reduce((low, each) => each[1] < low[1] ? each : low);
					for (const [pin, volts] of model.volts) {
						if (pin === zero) {
							continue;
						}
						// The current it holds once its load would draw more, at each pin above 0 V (D244).
						const limit = volts > 0 ? model.limitAmps : undefined;
						this.fixed.push({ element: { is: 'source', plus: nodeOf(part, pin), minus: nodeOf(part, zero), volts: volts - zeroVolts, ohms: volts > 0 ? ohms : 0, reference: true, ...limit !== undefined ? { limit } : {} }, tag: { part: part.name, pin, role: 'supply' } });
						// Its lead, a winding in the row of each pin above 0 V, carried where a capacitor shares its way (D211).
						if (volts > 0 && henries > 0) {
							this.windingParts.push({ part, role: 'supply', pin, ohms, henries, freewheels: false });
						}
					}
					break;
				}
				case 'regulator':
					if (figures?.is === 'regulator') {
						const enable = figures.enable && { node: nodeOf(part, figures.enable.pin), volts: figures.enable.volts };
						// Its drop in dropout is a line of its current: what it drops at no current, and a resistance from its input to its
						// output that brings it to its dropout at the current that is given at (D196).
						this.fixed.push({ element: { is: 'regulator', vin: nodeOf(part, 'VIN'), gnd: nodeOf(part, 'GND'), vout: nodeOf(part, 'VOUT'), volts: model.volts, dropoutVolts: figures.dropoutLeast, dropoutOhms: Math.max(0, figures.dropout - figures.dropoutLeast) / figures.amps, quiescent: figures.quiescent, ...enable ? { enable } : {} }, tag: { part: part.name, role: 'regulator' } });
						if (model.inputVolts !== undefined) {
							this.inputs.push({ part, input: 'VIN', most: model.inputVolts, fix: 'A regulator made for that input, with its "inputVolts" from its data sheet, or a lower input keeps it in its rating.' });
						}
					}
					break;
				case 'resistor':
					if (figures?.is === 'resistor') {
						this.fixed.push({ element: { is: 'resistor', a: nodeOf(part, '1'), b: nodeOf(part, '2'), ohms: figures.ohms }, tag: { part: part.name, role: 'resistor' } });
					}
					break;
				case 'capacitor':
					// Its voltage is a state of the run (D204); what it leaks is a resistance across it, which carries at rest.
					if (figures?.is === 'capacitor') {
						this.capacitors.push({ part: part.name, a: nodeOf(part, '1'), b: nodeOf(part, '2'), farads: figures.farads, ohms: figures.ohms });
						if (figures.leakOhms !== undefined) {
							this.fixed.push({ element: { is: 'resistor', a: nodeOf(part, '1'), b: nodeOf(part, '2'), ohms: figures.leakOhms }, tag: { part: part.name, role: 'capacitor' } });
						}
					}
					break;
				case 'inductor':
					// A winding without a turning (D206): at rest its resistance, a source of 0 V in its row; its current is a state.
					if (figures?.is === 'inductor') {
						this.fixed.push({ element: { is: 'source', plus: nodeOf(part, '1'), minus: nodeOf(part, '2'), volts: 0, ohms: figures.ohms }, tag: { part: part.name, role: 'inductor' } });
						this.windingParts.push({ part, role: 'inductor', ohms: figures.ohms, henries: figures.henries, freewheels: false });
					}
					break;
				case 'led':
					if (figures?.is === 'led') {
						this.fixed.push({ element: { is: 'light', a: nodeOf(part, 'A'), k: nodeOf(part, 'K'), curve: baseHalfBoardLightCurve(figures.volts) }, tag: { part: part.name, role: 'light' } });
					}
					break;
				case 'button':
					this.buttons.push(part);
					break;
				case 'chip':
				case 'clock':
				case 'reset':
				case 'logic':
				case 'i2c':
				case 'spi':
				case 'ssd1306':
				case 'flash': {
					const vcc = model.is === 'chip' ? BASEHALF_BOARD_CHIP_SUPPLY[model.chip].vcc : 'VCC';
					const nominal = baseHalfBoardSupplyVolts(circuit, nodeOf(part, vcc)) ?? BASEHALF_BOARD_CHIP_VOLTS_UNKNOWN;
					if (model.is === 'chip') {
						const chipFigures = BASEHALF_BOARD_CHIP_FIGURES[model.chip];
						// A chip whose own current is its core's on a pin of its own, as an RP2040's on DVDD, draws only its pins' own
						// from VCC (D208); its core's is drawn at its system clock in each state.
						const own = chipFigures.ownAt ? (chipFigures.pinsOwn ? chipFigures.pinsOwn.volts / chipFigures.pinsOwn.amps : Infinity) : baseHalfBoardOwnOhms(chipFigures, model.clock);
						this.drivers.push({ part, vcc, chip: { kind: model.chip, figures: chipFigures }, ownOhms: own, outputOhms: baseHalfBoardAtSupply(chipFigures.outputOhms, nominal), nominal });
					} else {
						// What a small part draws from its supply: its model's `amps`, or the round figure (D175); and from its battery, its
						// battery's (D213).
						const { battery, outputs } = registersOf(part);
						const batteryVolts = battery ? baseHalfBoardSupplyVolts(circuit, nodeOf(part, battery.pin)) ?? BASEHALF_BOARD_CHIP_VOLTS_UNKNOWN : 0;
						this.drivers.push({ part, vcc, ownOhms: nominal / (model.amps ?? BASEHALF_BOARD_SMALL_PART_AMPS), outputOhms: BASEHALF_BOARD_SMALL_PART_OUTPUT_OHMS, nominal, ...battery ? { battery: { pin: battery.pin, ohms: batteryVolts / battery.amps } } : {} });
						// The pins a part of registers drives make its states as a clock's and logic's outputs do (D213).
						if ((!isBusPart(part) || outputs) && !setup.quiet.has(part.name)) {
							this.others.push(part);
						}
					}
					break;
				}
			}
			const note = (figures as { readonly note?: string } | undefined)?.note;
			if (note) {
				this.notes.set(part.name, [note]);
			}
		}
		this.charge = this.supplies.map(() => 0);
		// A battery whose open-circuit voltage follows the charge it has given, from what it held at the start (D243).
		this.supplies.forEach((part, index) => {
			const model = part.model;
			if (model.is === 'supply' && model.curve) {
				const zero = Math.min(...model.volts.values());
				const highest = Math.max(...model.volts.values()) - zero;
				const given = model.capacity !== undefined && model.charge !== undefined ? model.capacity - model.charge : 0;
				this.cells.push({ index, part: part.name, curve: model.curve, given, highest, start: baseHalfBoardBatteryShare(model.curve, given, highest) });
			}
		});
		this.units = baseHalfBoardCapacitorUnits(this.capacitors);
		// Whether diodes carry a winding's current on where its way opens: a diode across it, or a bridge whose outputs it is
		// across (D195, D206). Then a capacitor on its way takes no part of its current (D206).
		this.windingParts.forEach((winding, place) => {
			const one = nodeOf(winding.part, '1'), two = nodeOf(winding.part, '2');
			const across = (a: string, b: string) => (a === one && b === two) || (a === two && b === one);
			const freewheels = circuit.parts.some(part => (part.model.is === 'diode' && across(nodeOf(part, 'A'), nodeOf(part, 'K')))
				|| (part.model.is === 'bridge' && baseHalfBoardBridgeChannels(part.model).some(channel => part.nodes.has(channel.out1) && part.nodes.has(channel.out2) && across(nodeOf(part, channel.out1), nodeOf(part, channel.out2)))));
			this.windingParts[place] = { ...winding, freewheels };
		});
		this.stateFrom = new Float64Array(this.units.length + this.windingParts.length);
		// A USB-C sink's capacitance on its VBUS at its connector: the capacitors its VBUS charges with nothing but resistance or
		// inductance between, held to the 10 uF a sink may show there (D211).
		this.usbSaid = this.usbCapacitance(circuit);
		this.units.forEach((unit, place) => {
			for (const member of unit.members) {
				const capacitor = this.capacitors[member.index];
				const figures = electrical.parts.get(capacitor.part);
				if (figures?.is === 'capacitor' && figures.ripple !== undefined) {
					this.rippled.push({ part: capacitor.part, ripple: figures.ripple, unit: place, share: member.share });
				}
			}
		});
		// A MOSFET's heat is followed where its figures are known (D191).
		const mosfetFigures = new Map<string, IBaseHalfBoardMosfetFigures>();
		for (const { part, ohms } of actuated.mosfets) {
			const heat = electrical.parts.get(part.name);
			if (heat?.is === 'mosfet') {
				mosfetFigures.set(part.name, { ohms, thermal: heat.thermal, junction: heat.junction, package: heat.package, switching: heat.switching });
			}
		}
		this.mosfetHeat = mosfetFigures.size > 0 ? new BaseHalfBoardMosfetHeat(mosfetFigures, this.ambient) : undefined;
		this.surges = new BaseHalfBoardSurges(surgeRatings);
		// A regulator's junction follows its heat over time where its package's network is known (D241).
		const junctionFigures = new Map<string, IBaseHalfBoardJunctionFigures>();
		for (const [name, figures] of electrical.parts) {
			if (figures.is === 'regulator' && figures.thermal !== undefined && figures.network !== undefined) {
				const curve = figures.networkOf !== undefined ? BASEHALF_BOARD_PACKAGE_NETWORK_THERMAL[figures.networkOf] : undefined;
				junctionFigures.set(name, { thermal: figures.thermal, network: figures.network, ...curve !== undefined ? { curve } : {}, junction: figures.junction });
			}
		}
		this.junctions = new BaseHalfBoardJunctions(junctionFigures, this.ambient);
		// A chip resistor's film follows its heat over time where its size's curve is known, in the air its rating is given in (D242).
		const filmFigures = new Map<string, IBaseHalfBoardJunctionFigures>();
		for (const [name, figures] of electrical.parts) {
			const network = figures.is === 'resistor' && figures.watts !== undefined ? BASEHALF_BOARD_RESISTOR_NETWORKS.find(([size]) => size === figures.size)?.[1] : undefined;
			const sized = figures.is === 'resistor' ? BASEHALF_BOARD_RESISTOR_WATTS.find(([size]) => size === figures.size)?.[1] : undefined;
			if (figures.is === 'resistor' && figures.watts !== undefined && network && sized !== undefined) {
				const rise = BASEHALF_BOARD_RESISTOR_FILM - BASEHALF_BOARD_RESISTOR_AIR;
				filmFigures.set(name, { thermal: rise / figures.watts, network, curve: rise / sized, junction: BASEHALF_BOARD_RESISTOR_FILM });
			}
		}
		this.films = new BaseHalfBoardJunctions(filmFigures, BASEHALF_BOARD_RESISTOR_AIR);
		// Each part's pin on each net, the first the part names there, by which a current into the net is said at its pin.
		this.copperHold = setup.copper ? new BaseHalfBoardCopperHold(setup.copper) : undefined;
		for (const part of circuit.parts) {
			for (const [pin, node] of part.nodes) {
				const key = `${part.name}\u0000${node}`;
				if (!this.pinOn.has(key)) {
					this.pinOn.set(key, `${part.name}.${pin}`);
				}
			}
		}
		// A motor's turning, a servo's drive and turning (D236), and what a stepper's driver draws (D238) follow time: the structure
		// of a state is not theirs.
		this.motorNames = new Set([
			...actuated.motors.map(motor => motor.part.name),
			...actuated.servos.flatMap(({ part }) => [part.name, `${part.name}${BASEHALF_BOARD_SERVO_TURNING}`]),
			...actuated.steppers.map(({ part }) => `${part.name}${BASEHALF_BOARD_STEPPER_WATTS}`)
		]);
		for (const driver of this.drivers) {
			const part = driver.part;
			// A chip's pins that drive and pull, without its supply pins: an RP2040's GPIO alone (D208).
			const supplies = new Set([...baseHalfBoardSupplyPins(part), 'GND']);
			this.chips.push(driver.chip && part.model.is === 'chip' ? {
				vcc: nodeOf(part, driver.vcc), gnd: nodeOf(part, 'GND'),
				pins: [...part.nodes].filter(([pin]) => !supplies.has(pin) && (part.model.is !== 'chip' || part.model.chip !== 'rp2040' || /^GPIO\d+$/.test(pin))),
				least: baseHalfBoardLeastSupply(driver.chip.figures, part.model.clock),
				recommended: baseHalfBoardAtSupply(driver.chip.figures.pinAmpsRecommended, driver.nominal),
				low: `low supply|${part.name}.${driver.vcc}`
			} : undefined);
		}
	}

	/** What a USB-C sink's capacitance on its VBUS finds, said at the run's first moment (D211). */
	private usbSaid: { readonly where: string; readonly message: string }[] | undefined;

	/**
	 * The capacitance a USB-C sink shows on its VBUS at its connector (D211):
	 * the capacitors between a net that its VBUS reaches and one that its
	 * ground reaches, each through resistors and inductors alone, added. A
	 * sink may show 10 uF there and no more, C(SNK) of Texas Instruments'
	 * TUSB422 (SLLSEW6C, section 6.5, p. 6): a source takes more for a short,
	 * or its current limit trips at the inrush. What is found, by each VBUS.
	 */
	private usbCapacitance(circuit: IBaseHalfBoardCircuit): { readonly where: string; readonly message: string }[] | undefined {
		const said: { readonly where: string; readonly message: string }[] = [];
		const nodeOf = (part: IBaseHalfBoardCircuitPart, pin: string) => part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
		/** The nets a net reaches through resistors and inductors alone. */
		const reach = (from: string): Set<string> => {
			const found = new Set([from]);
			for (const queue = [from]; queue.length > 0;) {
				const node = queue.pop()!;
				for (const part of circuit.parts) {
					if (part.model.is !== 'resistor' && part.model.is !== 'inductor') {
						continue;
					}
					const [one, two] = [nodeOf(part, '1'), nodeOf(part, '2')];
					const other = one === node ? two : two === node ? one : undefined;
					if (other !== undefined && !found.has(other)) {
						found.add(other);
						queue.push(other);
					}
				}
			}
			return found;
		};
		for (const part of this.supplies) {
			if (part.model.is !== 'supply' || !part.model.cc) {
				continue;
			}
			const grounds = new Set<string>();
			for (const [pin, volts] of part.model.volts) {
				if (volts === 0) {
					reach(nodeOf(part, pin)).forEach(node => grounds.add(node));
				}
			}
			for (const [pin, volts] of part.model.volts) {
				if (!(volts > 0)) {
					continue;
				}
				const on = reach(nodeOf(part, pin));
				const found = this.capacitors.filter(capacitor => (on.has(capacitor.a) && grounds.has(capacitor.b)) || (on.has(capacitor.b) && grounds.has(capacitor.a)));
				const farads = found.reduce((sum, capacitor) => sum + capacitor.farads, 0);
				if (farads > BASEHALF_BOARD_USB_SINK_FARADS * OVER) {
					const where = `${part.name}.${pin}`;
					said.push({ where, message: `${part.name} is a USB-C sink with ${faradsText(farads)} on its ${pin} at its connector (${listed(found.map(capacitor => capacitor.part))}), above the ${faradsText(BASEHALF_BOARD_USB_SINK_FARADS)} a sink may show there: a source may take it for a short and cut ${pin}, or its current limit trips at the inrush. Less capacitance on ${pin}, or a load switch with a slow start between ${pin} and the larger capacitors, keeps it within it.` });
				}
			}
		}
		return said.length > 0 ? said : undefined;
	}

	/**
	 * The run is in this state from a time on: what the chip's pins do, what
	 * the outputs of logic, clocks, and resets do, which buttons are pressed,
	 * and the levels of the circuit. A state that is new is worked out, and
	 * what it found is answered.
	 */
	enter(at: number, pins: ReadonlyMap<string, BaseHalfBoardPinState> | undefined, others: ReadonlyMap<string, ReadonlyMap<string, BaseHalfBoardPinState>>, pressed: ReadonlySet<string>, levels: IBaseHalfBoardCircuitState, variables?: ReadonlyMap<string, number>, natural = true): IBaseHalfBoardCurrentsFinding[] {
		if (!this.worked) {
			return [];
		}
		// A USB-C sink's capacitance on its VBUS, at the run's first moment (D211).
		const usb: IBaseHalfBoardCurrentsFinding[] = [];
		for (const { where, message } of this.usbSaid ?? []) {
			this.find(usb, 'over rating', where, [where], message);
		}
		this.usbSaid = undefined;
		if (usb.length > 0) {
			return [...usb.map(finding => ({ ...finding, lasted: true })), ...this.enter(at, pins, others, pressed, levels, variables, natural)];
		}
		// A battery's share of its full voltage by the charge it has given up to this moment, which follows time as a motor's turning
		// does, in steps of a millivolt (D243).
		if (this.cells.length > 0) {
			const all = new Map(variables ?? []);
			for (const [name, share] of this.batteryShares(at)) {
				all.set(name, share);
			}
			variables = all;
		}
		// A chip without power draws nothing and its pins drive nothing: its state is another (D187).
		let key = pins ? '' : '-';
		for (const state of pins?.values() ?? []) {
			key += state === 'pulldown' ? 'd' : state[0];
		}
		key += '|';
		// What each output drives, part by part: a part's outputs keep the order they were first driven in.
		for (const part of this.others) {
			for (const state of others.get(part.name)?.values() ?? []) {
				key += state[0];
			}
			key += ';';
		}
		key += '|';
		for (const button of this.buttons) {
			key += pressed.has(button.name) ? '1' : '0';
		}
		for (const encoder of this.actuated.encoders) {
			key += (pressed.has(baseHalfBoardContact(encoder.name, 'A')) ? '1' : '0') + (pressed.has(baseHalfBoardContact(encoder.name, 'B')) ? '1' : '0');
		}
		// What follows time, as a motor's turning, is a state's too; such states are kept only while it stays as it is. Each value
		// is compared with the last as their texts would be, and the text of those that are not a motor's is written where one of
		// them changes (D192).
		const values = this.values, slowValues = this.slowValues;
		let count = 0, slowCount = 0, moved = false, slowMoved = false;
		for (const [part, value] of variables ?? []) {
			if (count === values.length || !writtenAlike(values[count], value)) {
				values[count] = value;
				moved = true;
			}
			count++;
			if (!this.motorNames.has(part)) {
				if (slowCount === slowValues.length || !writtenAlike(slowValues[slowCount], value)) {
					slowValues[slowCount] = value;
					slowMoved = true;
				}
				slowCount++;
			}
		}
		if (count !== values.length) {
			values.length = count;
			moved = true;
		}
		if (slowCount !== slowValues.length) {
			slowValues.length = slowCount;
			slowMoved = true;
		}
		if (slowMoved) {
			this.slow = slowValues.map(value => `${value};`).join('');
		}
		if (key === this.key && !moved) {
			// The same state: a moment of the run's own still follows the windings to it, and holds what they carry (D187); and its
			// pieces follow what the capacitors and windings carry (D211).
			const findings: IBaseHalfBoardCurrentsFinding[] = [];
			this.advance(at, natural, findings);
			if (natural) {
				this.settlePieces(at, findings);
			}
			return findings.map(finding => ({ ...finding, lasted: true }));
		}
		const findings: IBaseHalfBoardCurrentsFinding[] = [];
		this.leave(at, natural, findings);
		// What was found up to here is of the state the run was in; what follows, of the one it enters.
		const lasted = findings.length;
		this.saying = this.holding;
		try {
			this.entered(at, key, moved, count > 0, pins, others, pressed, levels, findings, variables, natural);
		} finally {
			this.saying = undefined;
		}
		return findings.map((finding, index) => index < lasted ? { ...finding, lasted: true } : finding);
	}

	/** Enters a state that is not the one the run was in: worked out where it is new, and taken as the run's from this moment. */
	private entered(at: number, key: string, moved: boolean, valued: boolean, pins: ReadonlyMap<string, BaseHalfBoardPinState> | undefined, others: ReadonlyMap<string, ReadonlyMap<string, BaseHalfBoardPinState>>, pressed: ReadonlySet<string>, levels: IBaseHalfBoardCircuitState, findings: IBaseHalfBoardCurrentsFinding[], variables: ReadonlyMap<string, number> | undefined, natural: boolean): void {
		this.key = key;
		if (moved) {
			this.withValues.clear();
		}
		const kept = valued ? this.withValues : this.states;
		let state = kept.get(key);
		if (!state) {
			state = this.work(at, pins, others, pressed, levels, findings, variables);
			if (kept.size < MOST_STATES) {
				kept.set(key, state);
			}
		}
		// The pieces that what the capacitors and windings hold as the state begins gives, before a capacitor that sources hold takes
		// their voltage (D211): a regulator whose input a capacitor holds below what it drops begins in dropout or giving nothing.
		if (state.dynamics) {
			state = this.piecesFor(state, this.stateFrom) ?? state;
		}
		this.current = state;
		this.limitedIn(state, at);
		this.since = at;
		this.windingAt = at;
		// The capacitors and windings from this moment (D204, D206): each keeps what it holds, but a capacitor that sources hold takes
		// their voltage at once, with the charge that what holds it gives; and a winding whose way is open ends its current at once,
		// but where a diode carries it on in the way it flows (D187, D195).
		this.statesAt = at;
		this.carriedBy = undefined;
		const dynamics = state.dynamics;
		if (dynamics) {
			this.chargeTaken(state, baseHalfBoardStateEnter(this.units, dynamics.ways, dynamics.rest, this.stateFrom), this.charge);
			const nu = this.units.length;
			dynamics.windings.forEach((winding, m) => {
				const freewheel = dynamics.freewheels[m];
				const from = this.stateFrom[nu + m];
				const way = freewheel ? baseHalfBoardFreewheelAfter(from, freewheel, 0).way : undefined;
				if (dynamics.ways.carried[m] || !way || !freewheel || !way.carriers?.some(carrier => carrier.kind === 'avalanche')) {
					// An avalanche that went on until this moment ends here: the current is carried, or goes on another way, or is 0.
					this.avalancheEnds(winding.part, findings);
				}
				if (!dynamics.ways.carried[m] && !way) {
					// Where nothing carries a winding's current on, it ends at once, which no winding's can: the gap that opened its way
					// arcs, or a part on its way breaks down (D211).
					// A supply's lead that no capacitor shares a way with is at rest at once, as the parts' own capacitance holds it (D211);
					// and a winding whose current a supply at its limit holds is at what its rest gives (D244).
					if (Math.abs(from) > BASEHALF_BOARD_WINDING_NONE && natural && !state.fought && !winding.lead && !dynamics.ways.held[m]) {
						this.find(findings, 'over rating', winding.part, [], `${winding.part}'s way opens at ${seconds(at)} s while it carries ${ampsText(Math.abs(from))}, and nothing on its way carries the current on: its ${joulesText(winding.henries * from * from / 2)} goes into the gap that opened its way, which arcs, or a part on its way that breaks down. A diode across ${winding.part}, its cathode on the side of its supply, carries it on.`);
					}
					this.stateFrom[nu + m] = dynamics.rest[nu + m];
				} else if (!dynamics.ways.carried[m] && way && freewheel) {
					// A MOSFET in avalanche takes the winding's energy as the winding carries it through it, from its turn-off (D211).
					this.avalancheFrom(winding.part, way, from, at, natural && !state.fought, findings);
				}
			});
		}
		this.carryTo(at);
		this.carrying = this.carriedAsked ? this.ampsNow() : undefined;
		// What the chip's pins drove and which MOSFETs conducted, for what is said beside a MOSFET whose gate was never driven (D190).
		if (pins) {
			this.chipPins ??= [...pins.keys()];
			for (const [pin, does] of pins) {
				if (does === 'high' || does === 'low') {
					this.drove.add(pin);
				}
			}
		}
		for (const name of state.conducting ?? []) {
			this.everConducted.add(name);
		}
		// The heat of each MOSFET in this state, and a switch since the state before (D191).
		if (this.mosfetHeat && state.mosfets) {
			this.mosfetHeat.enter(at, state.mosfets, (part, message) => this.find(findings, 'over rating', part, [], message), natural && !state.fought);
		}
		// A regulator that its enable holds off in this state gives nothing while the run is in it (D187).
		for (const [part, entry] of this.heldOff) {
			const last = entry.spans[entry.spans.length - 1];
			if (last && last[1] === undefined && !state.enableOff?.has(part)) {
				if (last[0] === at) {
					entry.spans.pop();
				} else {
					last[1] = at;
				}
			}
		}
		for (const [part, why] of state.enableOff ?? []) {
			let entry = this.heldOff.get(part);
			if (!entry) {
				entry = { why, since: at, spans: [] };
				this.heldOff.set(part, entry);
			}
			const last = entry.spans[entry.spans.length - 1];
			if (!last || last[1] !== undefined) {
				entry.spans.push([at, undefined]);
			}
		}
		if (dynamics && natural) {
			this.record(state, this.currentsAt(state, at), at, findings, true);
		}
	}

	/**
	 * The capacitors and windings of a state (D204, D206): their ways in the
	 * set of equations of its solve, worked out once for its plan; the state
	 * at rest; and how each winding whose way is open goes on through its
	 * diodes. Nothing for a board without them, or a state whose equations
	 * have no single answer.
	 */
	private dynamicsOf(placed: readonly IPlaced[], solution: IBaseHalfBoardDcSolution, structure: IStructure): IDynamics | undefined {
		// A supply's lead is carried only with a capacitor: a board of neither capacitors nor other windings has none (D211).
		if (!this.charges) {
			return undefined;
		}
		const windings = this.windingsOf(structure, placed);
		const plan = solution.plan;
		let ways = plan && this.waysByPlan.get(plan);
		if (!ways) {
			ways = baseHalfBoardStateWays(this.units, windings, placed.map(each => each.element), solution);
			if (!ways) {
				return undefined;
			}
			if (plan) {
				this.waysByPlan.set(plan, ways);
			}
		}
		const carried = ways.carried;
		const freewheels = windings.map((winding, m) => carried[m] || winding.index < 0 ? undefined : this.freewheelOf(placed, solution, ways!, m, winding.index));
		// A supply whose lead a capacitor shares a way with says its lead's figures (D211).
		windings.forEach((winding, m) => {
			if (winding.lead && carried[m]) {
				this.leading.add(winding.part);
			}
		});
		// A diode a winding's current may go on through is held by its mean over each second; a MOSFET it may avalanche says its
		// figures of avalanche (D211).
		for (const freewheel of freewheels) {
			for (const way of [...freewheel?.forward ?? [], ...freewheel?.back ?? []]) {
				for (const carrier of way.carriers ?? []) {
					if (carrier.kind === 'diode' && !this.diodeMeans.has(carrier.part)) {
						this.diodeMeans.set(carrier.part, { sum: 0, most: undefined });
					} else if (carrier.kind === 'avalanche') {
						this.mayAvalanche.add(carrier.part);
					}
				}
			}
		}
		return { ways, rest: baseHalfBoardStateRest(this.units, windings, solution), windings, freewheels };
	}

	/** The windings of a structure, each with the place of its element among the structure's, which its states share. */
	private windingsOf(structure: IStructure, placed: readonly IPlaced[]): readonly IBaseHalfBoardStateWinding[] {
		let windings = this.windingsByStructure.get(structure);
		if (!windings) {
			windings = this.windingParts.map(winding => ({
				part: winding.part.name, henries: winding.henries, freewheels: winding.freewheels, ...winding.role === 'supply' ? { lead: true } : {},
				index: placed.findIndex(each => each.tag.role === winding.role && each.tag.part === winding.part.name && (winding.pin === undefined || each.tag.pin === winding.pin))
			}));
			this.windingsByStructure.set(structure, windings);
		}
		return windings;
	}

	/** The curve of a bridge's diodes, by its part's figures or a typical bridge's, worked out once for each bridge (D206). */
	private readonly bridgeCurves = new Map<string, readonly (readonly [number, number])[]>();
	/** The nodes whose voltage the capacitors and windings of a plan's state move, worked out once for each (D206). */
	private readonly movedByWays = new WeakMap<IBaseHalfBoardStateWays, ReadonlySet<string>>();

	/**
	 * The ways the current of a winding whose way is open goes on through
	 * (D195, D206, D211): its current leaves the winding at the end it flows
	 * out of and comes back at the other. An end that a source holds, one
	 * that a volt more in the winding's row does not move, takes it and gives
	 * it back as the circuit does; an end that nothing holds passes it only
	 * through a part that carries it from there to a node a source holds, or
	 * round to the winding's other end: a diode from its anode to its cathode;
	 * a MOSFET's body diode from its source to its drain, and its avalanche
	 * from its drain to its source at its breakdown voltage; a bridge's diode
	 * from an open output into `VM` and from the ground into an open output;
	 * and a microcontroller's pin that drives nothing, out to its supply and in
	 * from its ground through its clamps. What the way holds beside its parts'
	 * curves is what the circuit at rest holds between the two nodes it closes
	 * at. Nothing where nothing carries it.
	 */
	private freewheelOf(placed: readonly IPlaced[], solution: IBaseHalfBoardDcSolution, ways: IBaseHalfBoardStateWays, place: number, index: number): IBaseHalfBoardFreewheel | undefined {
		const winding = this.windingParts[place];
		const element = placed[index].element;
		if (element.is !== 'source' || winding.role === 'supply') {
			return undefined;
		}
		const nodeOf = (part: IBaseHalfBoardCircuitPart, pin: string) => part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
		const one = nodeOf(winding.part, '1'), two = nodeOf(winding.part, '2');
		const moves = ways.volts[this.units.length + place];
		/** A node a source holds: one with a voltage that a volt more in the winding's row does not move. */
		const held = (node: string): boolean => {
			if (node === BASEHALF_BOARD_GROUND) {
				return true;
			}
			// An island's reference is held as the ground is (D234): it has a voltage and no place among the unknowns.
			const at = ways.nodes.get(node);
			return solution.volts.has(node) && (at === undefined || !moves || Math.abs(moves[at]) < 1e-6);
		};
		const restOf = (node: string) => solution.volts.get(node) ?? 0;
		type Curve = readonly (readonly [number, number])[];
		interface IStep { readonly toward: string; readonly curve?: Curve; readonly carrier?: IBaseHalfBoardFreewheelCarrier }
		/** What carries the current out of a node toward a held one (`out`), or into it from one; or the node itself where it is held. */
		const steps = (node: string, out: boolean, other: string): IStep[] => {
			if (held(node)) {
				return [{ toward: node }];
			}
			const found: IStep[] = [];
			placed.forEach(({ element: each, tag }, at) => {
				if (each.is !== 'light' || (tag.role !== 'diode' && tag.role !== 'body')) {
					return;
				}
				// A diode, and a MOSFET's body diode, carry from their anode to their cathode.
				const from = out ? each.a : each.k, to = out ? each.k : each.a;
				if (from === node && (held(to) || to === other)) {
					found.push({ toward: to, curve: each.curve, carrier: { part: tag.part, kind: tag.role === 'body' ? 'body' : 'diode', element: at } });
				}
			});
			// A MOSFET that does not conduct, in avalanche from its drain to its source at its breakdown voltage (D211).
			for (const { part } of this.actuated.mosfets) {
				const drain = nodeOf(part, 'D'), source = nodeOf(part, 'S');
				const from = out ? drain : source, to = out ? source : drain;
				if (from === node && held(to) && part.model.is === 'mosfet') {
					const volts = part.model.drainVolts ?? BASEHALF_BOARD_MOSFET.drainVolts;
					let curve = this.avalancheCurves.get(part.name);
					if (!curve) {
						curve = [[volts, 0], [volts, 1e6]];
						this.avalancheCurves.set(part.name, curve);
					}
					const body = placed.findIndex(({ tag }) => tag.role === 'body' && tag.part === part.name);
					found.push({ toward: to, curve, carrier: { part: part.name, kind: 'avalanche', volts, ...body >= 0 ? { element: body } : {} } });
				}
			}
			// A bridge's diodes: from an open output into VM, and from the ground into an open output.
			for (const { part } of this.actuated.bridges) {
				if (part.model.is !== 'bridge') {
					continue;
				}
				const model = part.model;
				for (const channel of baseHalfBoardBridgeChannels(model)) {
					for (const pin of [channel.out1, channel.out2]) {
						if (!part.nodes.has(pin) || nodeOf(part, pin) !== node) {
							continue;
						}
						const toward = out ? nodeOf(part, 'VM') : nodeOf(part, 'GND');
						if (held(toward)) {
							let curve = this.bridgeCurves.get(part.name);
							if (!curve) {
								curve = baseHalfBoardDiodeCurve(model.diodeVolts ?? BASEHALF_BOARD_BRIDGE.diodeVolts, model.diodeAmps ?? BASEHALF_BOARD_BRIDGE.diodeAmps);
								this.bridgeCurves.set(part.name, curve);
							}
							found.push({ toward, curve, carrier: { part: part.name, pin, kind: 'bridge' } });
						}
					}
				}
			}
			// A microcontroller's pin that drives nothing: its clamps, out to its supply and in from its ground (D211).
			this.drivers.forEach((driver, place) => {
				const chip = this.chips[place];
				if (!chip) {
					return;
				}
				for (const [pin, on] of chip.pins) {
					const toward = out ? chip.vcc : chip.gnd;
					if (on === node && held(toward)) {
						this.clampCurve ??= baseHalfBoardDiodeCurve(BASEHALF_BOARD_DIODE.volts, BASEHALF_BOARD_DIODE.amps);
						found.push({ toward, curve: this.clampCurve, carrier: { part: driver.part.name, pin, kind: 'clamp' } });
					}
				}
			});
			return found;
		};
		/** The supply whose rail a node is: its pin above 0 V on it. */
		const supplyOn = (node: string) => placed.find(({ element: each, tag }) => tag.role === 'supply' && each.is === 'source' && each.volts > 0 && each.plus === node)?.tag.part;
		/** The ways for a current that leaves at one end and comes back at the other. */
		const waysOut = (exit: string, entry: string): IBaseHalfBoardFreewheelWay[] => {
			const found: IBaseHalfBoardFreewheelWay[] = [];
			const back = steps(entry, false, exit);
			for (const leave of steps(exit, true, entry)) {
				if (leave.toward === entry && leave.curve) {
					// Round the winding: the way closes through this part alone.
					found.push({ volts: 0, curves: [leave.curve], carriers: [leave.carrier!] });
					continue;
				}
				for (const come of back) {
					if (!leave.curve && !come.curve) {
						continue;
					}
					const curves = [leave.curve, come.curve].filter((curve): curve is Curve => curve !== undefined);
					const carriers = [leave.carrier, come.carrier].filter((carrier): carrier is IBaseHalfBoardFreewheelCarrier => carrier !== undefined);
					// Into a supply's rail it gives the current back to the supply; out of one, the supply gives it.
					const returns = supplyOn(leave.toward), draws = supplyOn(come.toward);
					found.push({
						volts: restOf(leave.toward) - restOf(come.toward), curves, carriers,
						...returns !== undefined ? { returns } : {}, ...draws !== undefined ? { draws } : {}
					});
				}
			}
			return found;
		};
		const forward = waysOut(two, one), back = waysOut(one, two);
		if (forward.length === 0 && back.length === 0) {
			return undefined;
		}
		return { turning: element.volts, ohms: winding.ohms, henries: winding.henries, forward, back };
	}

	/** Each MOSFET's avalanche, a voltage at every current, and a pin's clamp, by the typical diode's law (D211). */
	private readonly avalancheCurves = new Map<string, readonly (readonly [number, number])[]>();
	private clampCurve: readonly (readonly [number, number])[] | undefined;

	/**
	 * The capacitors and windings of the state the run is in at a time, and
	 * each member's drive then (D204, D206): the carried ones by their
	 * exponential, a winding whose way is open on its diodes, each from what
	 * it held at the state's start, so that asking at more moments changes
	 * nothing.
	 */
	private stateAt(state: IState, at: number): { readonly x: Float64Array; readonly drive: Float64Array } {
		const known = this.carriedBy;
		if (known && known.state === state && known.at === at) {
			return known;
		}
		const dynamics = state.dynamics!;
		const time = Math.max(0, at - this.statesAt);
		const { x, drive } = baseHalfBoardStateAfter(dynamics.ways, dynamics.rest, this.stateFrom, time);
		const nu = this.units.length;
		dynamics.freewheels.forEach((freewheel, m) => {
			if (freewheel) {
				x[nu + m] = baseHalfBoardFreewheelAfter(this.stateFrom[nu + m], freewheel, time).now;
			}
		});
		this.carriedBy = { state, at, x, drive };
		return this.carriedBy;
	}

	/** What the capacitors and windings add to the voltage of a node at a time: the answer of the node to each member's drive. */
	private movedVolts(state: IState, node: string, at: number): number {
		const ways = state.dynamics!.ways;
		const place = ways.nodes.get(node);
		if (place === undefined) {
			return 0;
		}
		const { drive } = this.stateAt(state, at);
		let sum = 0;
		for (let member = 0; member < drive.length; member++) {
			const volts = ways.volts[member];
			if (volts && drive[member] !== 0) {
				sum += volts[place] * drive[member];
			}
		}
		return sum;
	}

	/**
	 * The current of each element of a state at a time (D187, D204, D206):
	 * - `all`, its current at rest and its answer to what each capacitor and
	 *   winding drives then, each winding's element carrying the winding's
	 *   own current, on its diodes too;
	 * - `lasting`, what lasts: its current at rest and its share of each
	 *   winding whose way at rest carries a current, the capacitors carrying
	 *   nothing, by which ratings of what a part takes for good are held;
	 * - `carried`, as `all`, but a winding on its diodes as at rest, its
	 *   current no part of the state's solve: by which power in is power out.
	 */
	private currentsAt(state: IState, at: number, mode: 'all' | 'lasting' | 'carried' = 'all'): readonly number[] {
		return state.dynamics ? this.currentsWith(state, this.stateAt(state, at), mode) : [...state.amps!];
	}

	/** The current of each element of a state with its members and their drives as given, as `currentsAt` takes them (D211). */
	private currentsWith(state: IState, carriedNow: { readonly x: Float64Array; readonly drive: Float64Array }, mode: 'all' | 'lasting' | 'carried'): number[] {
		const currents = [...state.amps!];
		const dynamics = state.dynamics!;
		const { ways, rest, windings, freewheels } = dynamics;
		const nu = this.units.length;
		const { x, drive } = carriedNow;
		if (mode === 'lasting') {
			windings.forEach((_, m) => {
				const shares = ways.lasting[m];
				const away = x[nu + m] - rest[nu + m];
				if (shares && away !== 0) {
					for (let index = 0; index < currents.length; index++) {
						currents[index] += shares[index] * away;
					}
				}
			});
		} else {
			let moved = false;
			for (let member = 0; member < drive.length; member++) {
				const answer = ways.amps[member];
				if (answer && drive[member] !== 0) {
					moved = true;
					for (let index = 0; index < currents.length; index++) {
						currents[index] += answer[index] * drive[member];
					}
				}
			}
			// A current of less than a thousand-millionth of an ampere is 0, as the solve has it.
			if (moved) {
				for (let index = 0; index < currents.length; index++) {
					if (Math.abs(currents[index]) < 1e-9) {
						currents[index] = 0;
					}
				}
			}
		}
		// A winding's element carries its current, from its pin 2 to its pin 1 out of the circuit.
		windings.forEach((winding, m) => {
			if (winding.index < 0) {
				return;
			}
			const carried = ways.carried[m] === 1, onDiodes = freewheels[m] !== undefined;
			if (mode === 'all' ? carried || onDiodes : mode === 'lasting' ? ways.lasting[m] !== undefined || onDiodes : carried) {
				currents[winding.index] = -x[nu + m];
			}
		});
		// A winding's current on its way is the current of each part it passes (D211): a diode's forward, and a MOSFET's drain's,
		// through its body diode or, in avalanche, from its drain to its source, as the body diode's element carries it backward.
		if (mode === 'all') {
			freewheels.forEach((freewheel, m) => {
				const amps = freewheel ? Math.abs(x[nu + m]) : 0;
				if (amps === 0) {
					return;
				}
				for (const carrier of this.freewheelWayNow(freewheel!, m)?.carriers ?? []) {
					if (carrier.element !== undefined) {
						currents[carrier.element] += carrier.kind === 'avalanche' ? -amps : amps;
					}
				}
			});
		}
		return currents;
	}

	/** The way a winding's current goes on through in the state the run is in: the way of its current as the state began (D206). */
	private freewheelWayNow(freewheel: IBaseHalfBoardFreewheel, m: number): IBaseHalfBoardFreewheelWay | undefined {
		const from = this.stateFrom[this.units.length + m];
		return from === 0 ? undefined : baseHalfBoardFreewheelWay(from > 0 ? freewheel.forward : freewheel.back, Math.abs(from));
	}

	/** The state a phase is of, or the state itself (D211). */
	private ownState(state: IState): IState {
		return this.phaseOf.get(state) ?? state;
	}

	/** The phases of each state, by their pieces, and the state each phase is of (D211). */
	private readonly phases = new WeakMap<IState, Map<string, IState>>();
	private readonly phaseOf = new WeakMap<IState, IState>();
	/** The elements of each structure that have pieces, lights, diodes, and regulators, by their places. */
	private readonly piecesByStructure = new WeakMap<IStructure, readonly number[]>();
	/** The limits of the pieces of each state or phase, worked out once (D211). */
	private readonly limitsByState = new WeakMap<IState, readonly IPieceLimit[]>();

	private piecesOf(structure: IStructure): readonly number[] {
		let pieces = this.piecesByStructure.get(structure);
		if (!pieces) {
			pieces = structure.placed.flatMap(({ element }, index) => element.is === 'light' || element.is === 'regulator' || (element.is === 'source' && element.limit !== undefined) ? [index] : []);
			this.piecesByStructure.set(structure, pieces);
		}
		return pieces;
	}

	/**
	 * A phase of a state (D211): its circuit on these pieces, whatever its
	 * answer says of them, with its own rest, the rest its capacitors and
	 * windings go toward while its pieces are those, and its own ways; the
	 * state itself on the pieces of its rest. Worked out once for each.
	 * Nothing where those pieces have no answer.
	 */
	private phaseFor(state: IState, modes: readonly BaseHalfBoardDcMode[]): IState | undefined {
		const own = this.ownState(state);
		const pieces = this.piecesOf(own.structure!);
		const key = pieces.map(index => modes[index]).join();
		if (key === pieces.map(index => own.modes![index]).join()) {
			return own;
		}
		let kept = this.phases.get(own);
		if (!kept) {
			kept = new Map<string, IState>();
			this.phases.set(own, kept);
		}
		const known = kept.get(key);
		if (known) {
			return known;
		}
		const placed = own.placed!;
		const result = solveBaseHalfBoardDc(placed.map(each => each.element), { guess: modes, plans: this.plans, shape: own.structure!.key, fixed: true });
		if (!result.solution) {
			return undefined;
		}
		const solution = result.solution;
		const supplied = this.supplies.map(() => 0);
		placed.forEach(({ element, tag }, index) => {
			if (tag.role === 'supply' && element.is === 'source' && element.volts > 0) {
				supplied[this.supplies.findIndex(part => part.name === tag.part)] += solution.amps[index];
			}
		});
		const dynamics = this.dynamicsOf(placed, solution, own.structure!);
		const phase: IState = { ...own, supplies: supplied, volts: solution.volts, amps: solution.amps, modes: solution.modes, usable: solution.usable, dynamics, solution };
		this.phaseOf.set(phase, own);
		kept.set(key, phase);
		return phase;
	}

	/**
	 * The pieces of the state the run is in at a moment (D211): where what its
	 * capacitors and windings carry then contradicts a piece, as a regulator
	 * whose input a capacitor holds below what it drops, the run goes on from
	 * this moment on the pieces they give, found as the solve finds its
	 * guesses, each from the one before, and one at a time once a set of them
	 * comes back.
	 */
	private settlePieces(at: number, findings: IBaseHalfBoardCurrentsFinding[], natural = true): void {
		const state = this.current;
		if (!state?.supplies || !state.dynamics || !state.placed || !state.modes) {
			return;
		}
		const candidate = this.piecesFor(state, this.stateAt(state, at).x);
		if (candidate && candidate !== state) {
			this.switchPhase(at, candidate, natural, findings);
		}
	}

	/**
	 * The phase of a state whose pieces what its members hold contradicts
	 * nowhere, from a state or phase (D211): its pieces changed as the solve
	 * changes its guesses, each from the one before, and one at a time once a
	 * set of them comes back. Nothing where none is found in the solve's
	 * rounds, or a set of pieces has no answer.
	 */
	private piecesFor(state: IState, now: Float64Array): IState | undefined {
		if (!state.placed || !state.modes || !state.supplies) {
			return undefined;
		}
		const own = this.ownState(state);
		const pieces = this.piecesOf(own.structure!);
		// Where what the members carry moves no end of a piece, they contradict none: the state's pieces hold.
		if (pieces.length === 0 || (state.dynamics && this.limitsOf(state).length === 0)) {
			return state;
		}
		let candidate: IState | undefined = state;
		let wrong = this.contradictedAt(candidate, now, pieces);
		const modes = [...state.modes];
		const seen = new Set<string>();
		let oneAtATime = false;
		for (let round = 0; wrong.length > 0; round++) {
			if (round >= 4 * pieces.length + 8) {
				return undefined;
			}
			seen.add(pieces.map(index => modes[index]).join());
			if (!oneAtATime) {
				const before = [...modes];
				for (const each of wrong) {
					modes[each.index] = each.to;
				}
				if (seen.has(pieces.map(index => modes[index]).join())) {
					modes.splice(0, modes.length, ...before);
					oneAtATime = true;
				}
			}
			if (oneAtATime) {
				const most = wrong.reduce((best, each) => each.by > best.by ? each : best);
				modes[most.index] = most.to;
			}
			candidate = this.phaseFor(own, modes);
			if (!candidate) {
				return undefined;
			}
			wrong = this.contradictedAt(candidate, now, pieces);
		}
		return candidate;
	}

	/** The first moment each supply with a `limitAmps` gave it (D244). */
	private readonly limited = new Map<string, number>();

	/** Keeps the moment a supply first gives its limit, in a state or phase the run enters (D244). */
	private limitedIn(state: IState, at: number): void {
		state.placed?.forEach(({ element, tag }, index) => {
			if (tag.role === 'supply' && element.is === 'source' && state.modes?.[index] === 'limiting' && !this.limited.has(tag.part)) {
				this.limited.set(tag.part, at);
			}
		});
	}

	/** The pieces of a state or phase that what its members hold contradicts, each with how far and the piece it is to be on (D211). */
	private contradictedAt(state: IState, now: Float64Array, pieces: readonly number[]): { readonly index: number; readonly by: number; readonly to: BaseHalfBoardDcMode }[] {
		const dynamics = state.dynamics;
		let carriedNow: { readonly x: Float64Array; readonly drive: Float64Array };
		if (dynamics) {
			// A capacitor that sources hold in it takes their voltage at once, as it would entering it.
			const from = now.slice();
			baseHalfBoardStateEnter(this.units, dynamics.ways, dynamics.rest, from);
			carriedNow = baseHalfBoardStateAfter(dynamics.ways, dynamics.rest, from, 0);
		} else {
			carriedNow = { x: now, drive: new Float64Array(now.length) };
		}
		const ways = dynamics?.ways;
		const volts: IBaseHalfBoardDcVolts = {
			get: node => {
				const rest = state.volts.get(node);
				const place = ways?.nodes.get(node);
				if (rest === undefined || place === undefined) {
					return rest;
				}
				let sum = rest;
				for (let member = 0; member < carriedNow.drive.length; member++) {
					const moves = ways!.volts[member];
					if (moves && carriedNow.drive[member] !== 0) {
						sum += moves[place] * carriedNow.drive[member];
					}
				}
				return sum;
			},
			has: node => state.volts.has(node),
			same: (one, other) => state.volts.same(one, other)
		};
		const amps = dynamics ? this.currentsWith(state, carriedNow, 'carried') : [...state.amps!];
		const wrong: { readonly index: number; readonly by: number; readonly to: BaseHalfBoardDcMode }[] = [];
		for (const index of pieces) {
			const verdict = baseHalfBoardDcContradicted(state.placed![index].element, state.modes![index], volts, amps, index, state.usable?.[index] ?? true);
			if (verdict) {
				wrong.push({ index, ...verdict });
			}
		}
		// A supply at its limit holds a winding's current only once the winding carries what the limit leaves it: one that carries
		// less, as a motor switched on at rest, has the supply hold its voltage while its current rises to that (D244).
		if (dynamics && dynamics.ways.held.some(each => each === 1)) {
			const nu = this.units.length;
			const below = dynamics.windings.reduce((most, _, m) => {
				const rest = dynamics.rest[nu + m];
				return dynamics.ways.held[m] ? Math.max(most, (rest - now[nu + m]) * Math.sign(rest)) : most;
			}, 0);
			if (below > BASEHALF_BOARD_WINDING_NONE) {
				for (const index of pieces) {
					if (state.modes![index] === 'limiting' && !wrong.some(each => each.index === index)) {
						wrong.push({ index, by: below, to: 'on' });
					}
				}
			}
		}
		return wrong;
	}

	/**
	 * The run goes on from a moment on another phase of the state it is in
	 * (D211): what the phase before carried up to it is counted, as when a
	 * state is left, and the members go on from what they hold, a capacitor
	 * that sources hold in the new phase taking their voltage at once.
	 */
	private switchPhase(at: number, phase: IState, natural: boolean, findings: IBaseHalfBoardCurrentsFinding[]): void {
		this.leave(at, natural, findings);
		this.current = phase;
		this.limitedIn(phase, at);
		this.since = at;
		this.windingAt = at;
		this.statesAt = at;
		this.carriedBy = undefined;
		const dynamics = phase.dynamics;
		if (dynamics) {
			this.chargeTaken(phase, baseHalfBoardStateEnter(this.units, dynamics.ways, dynamics.rest, this.stateFrom), this.charge);
			const nu = this.units.length;
			dynamics.windings.forEach((_, m) => {
				const freewheel = dynamics.freewheels[m];
				if (!dynamics.ways.carried[m] && !(freewheel && baseHalfBoardFreewheelAfter(this.stateFrom[nu + m], freewheel, 0).way)) {
					this.stateFrom[nu + m] = dynamics.rest[nu + m];
				}
			});
		}
		this.carryTo(at);
		this.carrying = this.carriedAsked ? this.ampsNow() : undefined;
		if (dynamics && natural) {
			this.record(phase, this.currentsAt(phase, at), at, findings, true);
		}
	}

	/**
	 * The limits of the pieces of a state or phase (D211): for each light,
	 * diode, and regulator, the sums of its voltages and currents that keep it
	 * on its piece while they stay above their level, each as its value at
	 * rest and its weight on each member's drive. Only those the capacitors
	 * and windings move are kept.
	 */
	private limitsOf(state: IState): readonly IPieceLimit[] {
		let limits = this.limitsByState.get(state);
		if (limits) {
			return limits;
		}
		const found: IPieceLimit[] = [];
		const dynamics = state.dynamics!;
		const ways = dynamics.ways;
		const count = ways.volts.length;
		const node = (name: string, scale: number, into: { rest: number; weights: Float64Array }) => {
			const rest = state.volts.get(name);
			into.rest += scale * (rest ?? 0);
			const place = ways.nodes.get(name);
			if (place === undefined) {
				return;
			}
			for (let member = 0; member < count; member++) {
				const moves = ways.volts[member];
				if (moves) {
					into.weights[member] += scale * moves[place];
				}
			}
		};
		const current = (index: number, scale: number, into: { rest: number; weights: Float64Array }) => {
			into.rest += scale * state.amps![index];
			for (let member = 0; member < count; member++) {
				const answer = ways.amps[member];
				if (answer) {
					into.weights[member] += scale * answer[index];
				}
			}
		};
		const limit = (index: number, tolerance: number, ...terms: ((into: { rest: number; weights: Float64Array }) => void)[]) => {
			const into = { rest: 0, weights: new Float64Array(count) };
			for (const term of terms) {
				term(into);
			}
			if (into.weights.some(weight => weight !== 0)) {
				found.push({ index, rest: into.rest, weights: into.weights, level: -2 * tolerance });
			}
		};
		for (const index of this.piecesOf(state.structure!)) {
			const element = state.placed![index].element;
			const mode = state.modes![index];
			// A light is lit from 1 mA: the moment its current crosses it, either way, is a moment of the run, at which it is lit or
			// dark (D211).
			if (state.placed![index].tag.role === 'light') {
				const into = { rest: -BASEHALF_BOARD_LIGHT_LIT, weights: new Float64Array(count) };
				current(index, 1, into);
				if (into.weights.some(weight => weight !== 0)) {
					found.push({ index, rest: into.rest, weights: into.weights, level: 0, either: true });
				}
			}
			if (element.is === 'light') {
				if (typeof mode === 'number') {
					const line = baseHalfBoardDcLines(element.curve)[mode];
					const slack = 1e-9 + Math.abs(state.amps![index]) * 1e-9;
					// Its current at least the start of its piece, and at most its end.
					limit(index, slack, into => current(index, 1, into), into => into.rest -= line.from);
					if (Number.isFinite(line.to)) {
						limit(index, slack, into => current(index, -1, into), into => into.rest += line.to);
					}
				} else {
					// Dark while what is across it is below its first point's voltage.
					limit(index, 1e-9, into => node(element.a, -1, into), into => node(element.k, 1, into), into => into.rest += element.curve[0][0]);
				}
			} else if (element.is === 'regulator') {
				const ratio = element.ratio ?? 0;
				const input = (scale: number) => (into: { rest: number; weights: Float64Array }) => {
					node(element.vin, scale, into);
					node(element.gnd, -scale, into);
				};
				const enabled = element.enable ? [(into: { rest: number; weights: Float64Array }) => {
					node(element.enable!.node, 1, into);
					node(element.gnd, -1, into);
					into.rest -= element.enable!.volts;
				}] : [];
				if (mode === 'regulating') {
					// Its input less what it drops at its current at least what it holds; and its enable at least its level.
					limit(index, 1e-9, input(1 - ratio), into => current(index, -element.dropoutOhms, into), into => into.rest -= element.dropoutVolts + element.volts);
				} else if (mode === 'dropout') {
					// Its output at most what it holds, its input above its ground, and its current not running back.
					limit(index, 1e-9, input(ratio), into => node(element.vout, -1, into), into => node(element.gnd, 1, into), into => into.rest += element.volts);
					limit(index, 1e-9, input(1));
					limit(index, 1e-9, into => current(index, 1, into));
				} else {
					// It gives nothing while its input is not above its ground, or something holds its output at its input less what it
					// drops at no current or above while its input is below what it holds, or its enable is below its level: each end
					// a moment, at which what holds it is worked out again.
					limit(index, 1e-9, input(-1));
					limit(index, 1e-9, into => node(element.vout, 1, into), into => node(element.vin, -1, into), into => into.rest += element.dropoutVolts);
					limit(index, 1e-9, input(-(1 - ratio)), into => into.rest += element.volts);
					if (element.enable) {
						limit(index, 1e-9, into => {
							node(element.enable!.node, -1, into);
							node(element.gnd, 1, into);
							into.rest += element.enable!.volts;
						});
					}
				}
				if (mode !== 'off' && enabled.length > 0) {
					limit(index, 1e-9, ...enabled);
				}
			} else if (element.is === 'source' && element.limit !== undefined) {
				const most = element.limit;
				if (mode === 'limiting') {
					// At its limit while the voltage across it is below what it holds at that current (D244).
					limit(index, 1e-9, into => node(element.plus, -1, into), into => node(element.minus, 1, into), into => into.rest += element.volts - element.ohms * most);
				} else {
					// Holding its voltage while its current is not above its limit.
					limit(index, 1e-9 + most * 1e-9, into => current(index, -1, into), into => into.rest += most);
				}
			}
		}
		limits = found;
		this.limitsByState.set(state, limits);
		return limits;
	}

	/**
	 * The first moment after `at`, up to `until`, at which what the
	 * capacitors and windings of the state the run is in carry takes a light,
	 * a diode, or a regulator past an end of its piece (D211): the run makes a
	 * moment of its own there, at which the state goes on on the pieces it
	 * crossed onto. A limit whose rest lies farther from its level than its
	 * members can move it is not sought. Nothing where none is crossed.
	 */
	nextPieceChange(at: number, until: number): number | undefined {
		const state = this.current;
		if (!state?.supplies || !state.dynamics || !state.placed) {
			return undefined;
		}
		const limits = this.limitsOf(state);
		const leads = this.leadsOf(state.dynamics);
		if (limits.length === 0 && leads.size === 0) {
			return undefined;
		}
		const { ways, rest } = state.dynamics;
		const begin = Math.max(0, at - this.statesAt);
		const { x, drive } = this.stateAt(state, at);
		let soonest: number | undefined;
		for (const limit of limits) {
			let now = limit.rest;
			for (let member = 0; member < drive.length; member++) {
				if (limit.weights[member] !== 0) {
					now += limit.weights[member] * drive[member];
				}
			}
			let level = limit.level;
			if (limit.either) {
				// A light's 1 mA, crossed either way, to past what decides whether it is lit: lit from a thousand-millionth below it.
				const lit = now >= -BASEHALF_BOARD_LIGHT_LIT * 1e-9;
				level = lit ? -BASEHALF_BOARD_LIGHT_LIT * 2e-9 : -BASEHALF_BOARD_LIGHT_LIT * 1e-9 + 1e-15;
				// Not where its rest and its value now lie on one side, farther from it than it can move.
				const side = Math.sign(now - level);
				if (side === 0 || (Math.sign(limit.rest - level) === side && Math.abs(limit.rest - level) > baseHalfBoardStateBound(ways, rest, x, limit.weights))) {
					continue;
				}
			} else {
				// Already past its end: the next moment's settling sees it.
				if (!(now > limit.level)) {
					continue;
				}
				if (limit.rest - baseHalfBoardStateBound(ways, rest, x, limit.weights) > limit.level) {
					continue;
				}
			}
			const time = baseHalfBoardStateCrossing(ways, rest, this.stateFrom, limit.rest, limit.weights, level, begin, until - this.statesAt);
			if (time !== undefined && (soonest === undefined || time < soonest)) {
				soonest = time;
			}
		}
		// Where a supply's leads turn its current, a moment of the run's own, so that its peak is taken there: only where it could be
		// more than its most so far, by the bound of how far its current can stand from its rest (D211). Its current is its leads'
		// together, whose slope is the sum of each lead's voltage over its henries.
		const nu = this.units.length;
		for (const [part, members] of leads) {
			const sum = this.leadSum(state.dynamics, members);
			const most = this.most.get(part)?.amps ?? 0;
			if (!sum.weights || Math.abs(sum.rest) + baseHalfBoardStateBound(ways, rest, x, sum.weights) <= most * OVER) {
				continue;
			}
			const turns = new Float64Array(drive.length);
			for (const member of members) {
				if (ways.carried[member - nu] && ways.groupOf[member] >= 0) {
					turns[member] = 1 / this.windingParts[member - nu].henries;
				}
			}
			const time = baseHalfBoardStateCrossing(ways, rest, this.stateFrom, 0, turns, 0, begin, until - this.statesAt);
			if (time !== undefined && (soonest === undefined || time < soonest)) {
				soonest = time;
			}
		}
		return soonest === undefined ? undefined : this.statesAt + soonest;
	}

	/** The voltages of a state's nodes at a time, with what its capacitors and windings carry then. */
	private voltOf(state: IState, at: number): (node: string) => number | undefined {
		return state.dynamics ? node => {
			const rest = state.volts.get(node);
			return rest === undefined ? undefined : rest + this.movedVolts(state, node, at);
		} : node => state.volts.get(node);
	}

	/**
	 * Adds to each supply's charge what it gives for what each member took:
	 * each unit's charge drawn at its nodes, in coulombs, and each winding's
	 * flux, its inductance times how far its current moved, in volt-seconds
	 * (D204, D206).
	 */
	private chargeTaken(state: IState, taken: Float64Array, into: number[]): void {
		const ways = state.dynamics!.ways;
		for (let member = 0; member < taken.length; member++) {
			const answer = ways.amps[member];
			if (!answer || taken[member] === 0) {
				continue;
			}
			state.placed!.forEach(({ element, tag }, index) => {
				if (tag.role === 'supply' && element.is === 'source' && element.volts > 0 && answer[index] !== 0) {
					into[this.supplies.findIndex(part => part.name === tag.part)] += answer[index] * taken[member];
				}
			});
		}
	}

	/** What each carried member took from the start of the state the run is in to a time: a unit's charge, a winding's flux. */
	private movedTo(state: IState, at: number): Float64Array {
		const { x } = this.stateAt(state, at);
		const ways = state.dynamics!.ways;
		const nu = this.units.length;
		return Float64Array.from(x, (value, member) => {
			if (ways.groupOf[member] < 0) {
				return 0;
			}
			const inertia = member < nu ? this.units[member].farads : this.windingParts[member - nu].henries;
			return inertia * (value - this.stateFrom[member]);
		});
	}

	/** The place of each capacitor's leakage among the elements of a structure, by its part. */
	private leaksOf(structure: IStructure, placed: readonly IPlaced[]): ReadonlyMap<string, number> {
		let leaks = this.leaks.get(structure);
		if (!leaks) {
			const found = new Map<string, number>();
			placed.forEach(({ tag }, index) => {
				if (tag.role === 'capacitor') {
					found.set(tag.part, index);
				}
			});
			leaks = found;
			this.leaks.set(structure, leaks);
		}
		return leaks;
	}

	/**
	 * Takes the most current of each capacitor at a moment, with the heat of
	 * its series resistance and its leakage, and holds its voltage to the one
	 * it is rated for (D204).
	 */
	private recordCapacitors(state: IState, currents: readonly number[], at: number, findings: IBaseHalfBoardCurrentsFinding[]): void {
		const carried = this.stateAt(state, at);
		const leaks = this.leaksOf(state.structure!, state.placed!);
		this.units.forEach((unit, place) => {
			for (const member of unit.members) {
				const capacitor = this.capacitors[member.index];
				const leak = leaks.get(capacitor.part);
				const own = member.sign * member.share * carried.drive[place];
				const leaking = leak !== undefined ? currents[leak] : 0;
				const amps = Math.abs(own + leaking);
				const leakElement = leak !== undefined ? state.placed![leak].element : undefined;
				const watts = capacitor.ohms * own * own + (leakElement?.is === 'resistor' ? leaking * leaking * leakElement.ohms : 0);
				const before = this.most.get(capacitor.part);
				if (!before) {
					this.most.set(capacitor.part, { amps, watts, at: amps > 0 ? at : undefined });
				} else if (amps > before.amps && figure(amps) > figure(before.amps)) {
					before.amps = amps;
					before.watts = watts;
					before.at = at;
				}
				const figures = this.electrical.parts.get(capacitor.part);
				const volts = member.sign * carried.x[place];
				if (!state.fought && figures?.is === 'capacitor' && figures.volts !== undefined && Math.abs(volts) > figures.volts * OVER && !this.said.has(`over|${capacitor.part}`)) {
					this.find(findings, 'over rating', capacitor.part, [], `${capacitor.part} is at ${voltsText(volts)} from ${seconds(at)} s, above the ${voltsText(figures.volts)} it is rated for. A capacitor rated for more, or less across it, keeps it in its rating.`);
				}
			}
		});
	}

	/**
	 * Adds the square of the current of each capacitor that gives a ripple
	 * current, from where it was added to, up to a time in the state the run is
	 * in, exactly, and holds each second that ends on the way to its ripple:
	 * the mean of its current's square over the second against the square of
	 * its `ripple` (D206).
	 */
	private rippleTo(state: IState | undefined, at: number, findings: IBaseHalfBoardCurrentsFinding[]): void {
		if (this.rippled.length === 0 && this.diodeMeans.size === 0) {
			return;
		}
		const dynamics = state?.supplies ? state.dynamics : undefined;
		while (this.rippleAt < at) {
			const second = Math.floor(this.rippleAt) + 1;
			const end = Math.min(at, second);
			if (dynamics) {
				for (const { part, unit, share } of this.rippled) {
					const square = baseHalfBoardStateSquare(dynamics.ways, dynamics.rest, this.stateFrom, this.rippleAt - this.statesAt, end - this.statesAt, unit);
					this.rippleSums.set(part, (this.rippleSums.get(part) ?? 0) + share * share * square);
				}
				// What each diode a winding's current may go on through carried, exactly (D211).
				for (const [part, mean] of this.diodeMeans) {
					mean.sum += this.diodeCharge(state!, part, this.rippleAt, end);
				}
			}
			this.rippleAt = end;
			if (end === second) {
				this.rippleHeld(second - 1, findings);
				this.meansHeld(second - 1, findings);
			}
		}
	}

	/**
	 * What a diode carries forward between two times of the state the run is
	 * in, in ampere-seconds (D211): its current at rest over the span and its
	 * answer to what each capacitor and winding moved, C du and L di, exactly;
	 * and each winding's current on a way through it.
	 */
	private diodeCharge(state: IState, part: string, begin: number, end: number): number {
		const dynamics = state.dynamics!;
		const index = state.placed!.findIndex(({ tag }) => tag.role === 'diode' && tag.part === part);
		let charge = 0;
		if (index >= 0) {
			charge += state.amps![index] * (end - begin);
			const before = this.movedTo(state, begin), after = this.movedTo(state, end);
			for (let member = 0; member < before.length; member++) {
				const answer = dynamics.ways.amps[member];
				if (answer && answer[index] !== 0) {
					charge += answer[index] * (after[member] - before[member]);
				}
			}
		}
		const nu = this.units.length;
		dynamics.freewheels.forEach((freewheel, m) => {
			if (freewheel && this.freewheelWayNow(freewheel, m)?.carriers?.some(carrier => carrier.kind === 'diode' && carrier.part === part)) {
				const from = this.stateFrom[nu + m];
				charge += Math.abs(baseHalfBoardFreewheelAfter(from, freewheel, end - this.statesAt).charge - baseHalfBoardFreewheelAfter(from, freewheel, begin - this.statesAt).charge);
			}
		});
		return Math.max(0, charge);
	}

	/**
	 * Adds to each pulse of a diode held by its I2t the square of its forward
	 * current up to a time, in the state the run is in, and finds one whose
	 * square passes its rating, with when it passed (D240).
	 */
	private surgeTo(state: IState | undefined, at: number, findings: IBaseHalfBoardCurrentsFinding[]): void {
		if (!this.surges.holding) {
			return;
		}
		// A span is followed in pieces, each held at its mean square: where its current is steady, 16 where the span is long beside the
		// width, so that a heat that turns within it is seen; where its capacitors and windings move it, 256 where it is long, and
		// pieces of a sixty-fourth of the state's shortest time, to 4096.
		const shortest = state?.dynamics ? baseHalfBoardStateShortest(state.dynamics.ways) : Infinity;
		const passed = this.surges.to(at, (part, begin, end, tolerance) => this.forwardSquare(state, part, begin, end, tolerance), (part, begin, end) => {
			const long = end - begin > this.surges.rating(part)!.width / 64;
			return !Number.isFinite(shortest) ? (long ? 16 : 1) : Math.min(4096, Math.max(long ? 256 : 1, Math.ceil((end - begin) * 64 / shortest)));
		});
		for (const { part, pulse } of passed) {
			const rating = this.surges.rating(part)!;
			const surge = this.diodes.get(part)!.surge!;
			if (!state?.fought) {
				this.find(findings, 'over rating', part, [], `${part} carries a pulse from ${seconds(pulse.from)} s, ${ampsText(pulse.peak)} at its peak, whose heat at its junction passes at ${seconds(pulse.passed!)} s the hottest that a single half sine of ${microseconds(rating.width)} at its surge current of ${ampsText(surge)}, ${squareText(rating.square)}, makes it: its I\u00b2t over its first ${microseconds(pulse.passed! - pulse.from)} is ${squareText(pulse.passedSquare!)}, and a pulse that short heats the junction before its heat spreads into the die, so it takes less than the half sine's. A diode of a larger surge current, or more resistance in the pulse's way, keeps it within it.`);
			}
		}
	}

	/**
	 * The pieces a span of the state the run is in is followed in, each held
	 * at its own mean heat, so that where a part's junction goes does not
	 * hang on where the run's moments cut its spans (D241): the span whole
	 * where nothing in the state moves its heat; where capacitors or windings
	 * do, pieces no longer than the larger of a sixteenth of the state's
	 * shortest time and the part's shortest term, or than a sixteenth of the
	 * time since the state began, as what moves the heat dies away by then.
	 */
	private heatPieces(state: IState | undefined, from: number, at: number, term: number): (readonly [number, number])[] {
		if (!state?.dynamics) {
			return [[from, at]];
		}
		const least = Math.max(baseHalfBoardStateShortest(state.dynamics.ways) / 16, term);
		const pieces: [number, number][] = [];
		for (let begin = from; begin < at;) {
			const length = Math.max(least, (begin - this.statesAt) / 16);
			const end = at - begin <= length * 1.0001 ? at : begin + length;
			pieces.push([begin, end]);
			begin = end;
		}
		return pieces;
	}

	/**
	 * Follows each regulator's junction to a time, from where it was followed
	 * to, by its heat over the span in the state the run is in, in pieces each
	 * held at its mean (D241): its junction above its most is `over rating`,
	 * from the time it passed it, or said beside it where it already is.
	 */
	private junctionsTo(state: IState | undefined, at: number, findings: IBaseHalfBoardCurrentsFinding[]): void {
		for (const part of this.junctions.parts) {
			const from = this.junctions.at(part);
			if (!(at > from)) {
				continue;
			}
			let passed: number | undefined, watts = 0;
			// By the closed form of its heat where the state's drives have one (D256), else in pieces each held at its mean (D241).
			const exactly = state?.dynamics && from >= this.statesAt ? this.regulatorWatts(state, part) : undefined;
			if (exactly) {
				const followed = this.junctions.followExactly(part, exactly, this.statesAt, at);
				passed = followed?.passed;
				watts = followed?.watts ?? 0;
			} else {
				for (const [begin, end] of this.heatPieces(state, from, at, this.junctions.shortest(part))) {
					const piece = this.regulatorHeat(state, part, begin, end) / (end - begin);
					const now = this.junctions.follow(part, piece, end);
					if (now !== undefined && passed === undefined) {
						passed = now;
						watts = piece;
					}
				}
			}
			if (passed === undefined) {
				continue;
			}
			const figures = this.electrical.parts.get(part);
			if (figures?.is !== 'regulator' || figures.thermal === undefined) {
				continue;
			}
			const steady = this.ambient + watts * figures.thermal;
			const through = figures.package !== undefined ? `the ${figure(figures.thermal)} \u00b0C/W of a ${figures.package}` : `the ${figure(figures.thermal)} \u00b0C/W its "watts" give`;
			const heat = `junction passes the ${celsius(figures.junction)} it takes at ${seconds(passed)} s: it turns ${wattsText(watts)} into heat, which in time puts it at ${celsius(steady)} with ${celsius(this.ambient)} around it, through ${through} to the air`;
			// The smallest package of the table that takes its heat for good in this air, as for a regulator held in a state (D173).
			const takes = (thermal: number) => Math.max(0, figures.junction - this.ambient) / thermal;
			const larger = BASEHALF_BOARD_PACKAGE_THERMAL.map(([name, thermal]) => [name, takes(thermal)] as const).filter(([, most]) => most >= watts).sort((a, b) => a[1] - b[1])[0];
			if (!this.said.has(`over|${part}`) && !state?.fought) {
				this.find(findings, 'over rating', part, [], `${part}'s ${heat}. A lower input, less current, ${larger ? `a package that takes the heat (a ${larger[0]} takes ${wattsText(larger[1])}), ` : ''}or a regulator that switches keeps it cool.`);
			} else {
				this.say(part, 'junction', `Its ${heat}.`, true);
			}
		}
	}

	/**
	 * At the end of a run, each regulator whose junction did not pass its most
	 * in the run but whose mean heat over the run, held for good, would put it
	 * past it: said beside it, as what it assumes, not found (D241).
	 */
	private junctionsLast(ran: number): void {
		for (const part of this.junctions.parts) {
			const mean = this.junctions.mean(part);
			const most = this.junctions.most(part);
			const figures = this.electrical.parts.get(part);
			if (!mean || !most || figures?.is !== 'regulator' || figures.thermal === undefined || most.celsius >= figures.junction || !(mean.celsius > figures.junction)) {
				continue;
			}
			const through = figures.package !== undefined ? `the ${figure(figures.thermal)} \u00b0C/W of a ${figures.package}` : `the ${figure(figures.thermal)} \u00b0C/W its "watts" give`;
			this.say(part, 'lasting', `It turned ${wattsText(mean.watts)} into heat on average over the run, which held for good would put its junction at ${celsius(mean.celsius)} with ${celsius(this.ambient)} around it, through ${through} to the air, past the ${celsius(figures.junction)} it takes: in the run, ${seconds(ran)} s, it was at ${celsius(most.celsius)} at most.`, true);
		}
	}

	/**
	 * Follows each chip resistor's film to a time by its heat over the span in
	 * the state the run is in (D242): its film past what its rating keeps it
	 * at is `over rating`, from the time it passed it.
	 */
	private filmsTo(state: IState | undefined, at: number, findings: IBaseHalfBoardCurrentsFinding[]): void {
		for (const part of this.films.parts) {
			const from = this.films.at(part);
			if (!(at > from)) {
				continue;
			}
			let passed: number | undefined, watts = 0;
			// By the closed form of its heat where the state's drives have one (D256), else in pieces each held at its mean (D242).
			const exactly = state?.dynamics && from >= this.statesAt ? this.resistorWatts(state, part) : undefined;
			if (exactly) {
				const followed = this.films.followExactly(part, exactly, this.statesAt, at);
				passed = followed?.passed;
				watts = followed?.watts ?? 0;
			} else {
				for (const [begin, end] of this.heatPieces(state, from, at, this.films.shortest(part))) {
					const piece = this.resistorHeat(state, part, begin, end) / (end - begin);
					const now = this.films.follow(part, piece, end);
					if (now !== undefined && passed === undefined) {
						passed = now;
						watts = piece;
					}
				}
			}
			const figures = this.electrical.parts.get(part);
			if (passed === undefined || figures?.is !== 'resistor' || figures.watts === undefined || this.said.has(`over|${part}`) || state?.fought) {
				continue;
			}
			this.find(findings, 'over rating', part, [], `${part} turns ${wattsText(watts)} into heat, above the ${wattsText(figures.watts)} ${figures.size === undefined ? 'of its "watts"' : `of a resistor in a ${figures.size}`}, and passes what that lets it at ${seconds(passed)} s: by its size's curve of a single pulse, a resistor takes more than its rating only for a time. ${resistorFix(watts)}`);
		}
	}

	/** At the end of a run, each chip resistor whose film did not pass in the run but whose mean heat over the run is above its rating: said beside it, not found (D242). */
	private filmsLast(ran: number): void {
		for (const part of this.films.parts) {
			const mean = this.films.mean(part);
			const figures = this.electrical.parts.get(part);
			if (!mean || figures?.is !== 'resistor' || figures.watts === undefined || this.films.celsius(part) >= BASEHALF_BOARD_RESISTOR_FILM || this.said.has(`over|${part}`) || !(mean.watts > figures.watts * (1 + 1e-9))) {
				continue;
			}
			this.say(part, 'lasting', `It turned ${wattsText(mean.watts)} into heat on average over the run, above the ${wattsText(figures.watts)} ${figures.size === undefined ? 'of its "watts"' : `of a resistor in a ${figures.size}`}, which it takes for good: in the run, ${seconds(ran)} s, it was within what its size's curve of a single pulse lets it.`, true);
		}
	}

	/** Where a part of a role is among a state's elements, kept for each state: its heat is asked at each moment (D241, D242). */
	private placedIndex(state: IState, role: string, part: string): number {
		let indices = this.indices.get(state);
		if (!indices) {
			indices = new Map();
			state.placed!.forEach(({ tag }, index) => {
				if ((tag.role === 'resistor' || tag.role === 'regulator') && !indices!.has(`${tag.role}|${tag.part}`)) {
					indices!.set(`${tag.role}|${tag.part}`, index);
				}
			});
			this.indices.set(state, indices);
		}
		return indices.get(`${role}|${part}`) ?? -1;
	}

	/**
	 * The heat a resistor turns its current into at each time since the state
	 * the run is in began, as a sum of exponentials (D256): the square of the
	 * voltage across it over its resistance, each node's voltage its rest and
	 * its answer to each member's drive. Kept for the state and where it
	 * began; nothing where a group of its members has no modes.
	 */
	private resistorWatts(state: IState, part: string): IBaseHalfBoardExponentials | undefined {
		// A resistor that no member's drive moves holds its heat through the state, which needs none of the drives (D256).
		if (!this.movedBy(state, part)) {
			return this.restWatts(state, part);
		}
		const drives = this.drivesOf(state);
		if (!drives) {
			return undefined;
		}
		let watts = drives.watts.get(part);
		if (watts === undefined) {
			watts = this.squaredOverOhms(state, part, drives.drives);
			drives.watts.set(part, watts);
		}
		return watts ?? undefined;
	}

	/**
	 * The heat a regulator turns its drop and its own current into at each
	 * time since the state the run is in began, as a sum of exponentials
	 * (D256): (Vin - Vout) I + (Vin - ground) times its quiescent current, each
	 * voltage and its current its rest and its answer to each member's drive.
	 * Kept for the state and where it began; nothing where a group of its
	 * members has no modes.
	 */
	private regulatorWatts(state: IState, part: string): IBaseHalfBoardExponentials | undefined {
		const drives = this.drivesOf(state);
		if (!drives) {
			return undefined;
		}
		const key = `regulator|${part}`;
		let watts = drives.watts.get(key);
		if (watts === undefined) {
			watts = this.regulatorWattsOf(state, part, drives.drives);
			drives.watts.set(key, watts);
		}
		return watts ?? undefined;
	}

	private regulatorWattsOf(state: IState, part: string, drives: readonly (IBaseHalfBoardExponentials | undefined)[]): IBaseHalfBoardExponentials {
		if (!state.supplies || !state.placed || !state.amps || !state.modes) {
			return baseHalfBoardConstant(0);
		}
		const index = this.placedIndex(state, 'regulator', part);
		const element = index >= 0 ? state.placed[index].element : undefined;
		if (!element || element.is !== 'regulator' || state.modes[index] === 'off') {
			return baseHalfBoardConstant(0);
		}
		const ways = state.dynamics!.ways;
		// A node's voltage as `voltOf` gives it: nothing where it has no rest, else its rest and what moves it.
		const volt = (node: string, into: BaseHalfBoardExponentialsBuilder, sign: number) => {
			const rest = state.volts.get(node);
			if (rest === undefined) {
				return;
			}
			into.addConstant(sign * rest);
			const place = ways.nodes.get(node);
			if (place === undefined) {
				return;
			}
			for (let member = 0; member < drives.length; member++) {
				const volts = ways.volts[member];
				const drive = drives[member];
				if (volts && drive) {
					into.addScaled(drive, sign * volts[place]);
				}
			}
		};
		const drop = new BaseHalfBoardExponentialsBuilder();
		volt(element.vin, drop, 1);
		volt(element.vout, drop, -1);
		// Its current at rest and its answer to each member's drive, as `currentsAt` gives it.
		const amps = new BaseHalfBoardExponentialsBuilder(state.amps[index]);
		for (let member = 0; member < drives.length; member++) {
			const answer = ways.amps[member];
			const drive = drives[member];
			if (answer && drive && answer[index] !== 0) {
				amps.addScaled(drive, answer[index]);
			}
		}
		const own = new BaseHalfBoardExponentialsBuilder();
		volt(element.vin, own, element.quiescent);
		volt(element.gnd, own, -element.quiescent);
		const watts = new BaseHalfBoardExponentialsBuilder();
		watts.addScaled(baseHalfBoardExponentialsProduct(drop.build(), amps.build()), 1);
		watts.addScaled(own.build(), 1);
		return watts.build();
	}

	/** Whether any member's drive moves the voltage across a resistor in the ways of a state, kept for the ways. */
	private movedBy(state: IState, part: string): boolean {
		const ways = state.dynamics!.ways;
		let moved = this.resistorsMoved.get(ways);
		if (!moved) {
			moved = new Map();
			this.resistorsMoved.set(ways, moved);
		}
		let is = moved.get(part);
		if (is === undefined) {
			is = false;
			const index = state.placed ? this.placedIndex(state, 'resistor', part) : -1;
			const element = index >= 0 ? state.placed![index].element : undefined;
			if (element?.is === 'resistor') {
				const a = ways.nodes.get(element.a), b = ways.nodes.get(element.b);
				for (const volts of ways.volts) {
					if (volts && ((a !== undefined && volts[a] !== 0) || (b !== undefined && volts[b] !== 0))) {
						is = true;
						break;
					}
				}
			}
			moved.set(part, is);
		}
		return is;
	}

	/** A resistor's heat in a state whose drives do not move it: the square of the voltage across it at rest over its resistance. */
	private restWatts(state: IState, part: string): IBaseHalfBoardExponentials {
		if (!state.supplies || !state.placed || !state.amps) {
			return baseHalfBoardConstant(0);
		}
		const index = this.placedIndex(state, 'resistor', part);
		const element = index >= 0 ? state.placed[index].element : undefined;
		if (!element || element.is !== 'resistor' || !(element.ohms > 0)) {
			return baseHalfBoardConstant(0);
		}
		const across = (state.volts.get(element.a) ?? 0) - (state.volts.get(element.b) ?? 0);
		return baseHalfBoardConstant(across * across / element.ohms);
	}

	private squaredOverOhms(state: IState, part: string, drives: readonly (IBaseHalfBoardExponentials | undefined)[]): IBaseHalfBoardExponentials | null {
		if (!state.supplies || !state.placed || !state.amps) {
			return baseHalfBoardConstant(0);
		}
		const index = this.placedIndex(state, 'resistor', part);
		const element = index >= 0 ? state.placed[index].element : undefined;
		if (!element || element.is !== 'resistor' || !(element.ohms > 0)) {
			return baseHalfBoardConstant(0);
		}
		const ways = state.dynamics!.ways;
		// The voltage across it, as `voltOf` gives each end: nothing where its node has no rest, else its rest and what moves it.
		const across = new BaseHalfBoardExponentialsBuilder();
		const end = (node: string, sign: number) => {
			const rest = state.volts.get(node);
			if (rest === undefined) {
				return;
			}
			across.addConstant(sign * rest);
			const place = ways.nodes.get(node);
			if (place === undefined) {
				return;
			}
			for (let member = 0; member < drives.length; member++) {
				const volts = ways.volts[member];
				const drive = drives[member];
				if (volts && drive) {
					across.addScaled(drive, sign * volts[place]);
				}
			}
		};
		end(element.a, 1);
		end(element.b, -1);
		const volts = across.build();
		if (volts.re.length === 0) {
			return baseHalfBoardConstant(volts.constant * volts.constant / element.ohms);
		}
		const square = baseHalfBoardExponentialsProduct(volts, volts);
		const watts = new BaseHalfBoardExponentialsBuilder();
		watts.addScaled(square, 1 / element.ohms);
		return watts.build();
	}

	/** Each member's drive in the state the run is in as sums of exponentials, kept while the state and where it began stay. */
	private drivesOf(state: IState): IDrives | undefined {
		const known = this.drivesKept;
		if (known && known.state === state && known.at === this.statesAt && known.from.length === this.stateFrom.length && known.from.every((value, index) => Object.is(value, this.stateFrom[index]))) {
			return known.kept;
		}
		const dynamics = state.dynamics!;
		const drives = baseHalfBoardStateDriveExponentials(dynamics.ways, dynamics.rest, this.stateFrom);
		const kept = drives ? { drives, watts: new Map<string, IBaseHalfBoardExponentials | null>() } : undefined;
		this.drivesKept = { state, at: this.statesAt, from: this.stateFrom.slice(), kept };
		return kept;
	}

	/** The heat a resistor turns its current into between two times of the state the run is in, in joules, by the state's closed form (D242). */
	private resistorHeat(state: IState | undefined, part: string, begin: number, end: number): number {
		if (!state?.supplies || !state.placed || !state.amps) {
			return 0;
		}
		const index = this.placedIndex(state, 'resistor', part);
		const element = index >= 0 ? state.placed[index].element : undefined;
		if (!element || element.is !== 'resistor' || !(element.ohms > 0)) {
			return 0;
		}
		const watts = (t: number) => {
			const volt = this.voltOf(state, t);
			const across = (volt(element.a) ?? 0) - (volt(element.b) ?? 0);
			return across * across / element.ohms;
		};
		if (!state.dynamics) {
			return watts(begin) * (end - begin);
		}
		return baseHalfBoardIntegral(watts, begin, end, Math.abs(watts(begin)) * (end - begin) * 1e-6 + 1e-15, baseHalfBoardStateShortest(state.dynamics.ways), 1);
	}

	/**
	 * The heat a regulator turns its drop and its own current into between two
	 * times of the state the run is in, in joules: what comes in at its input
	 * less what goes out at its output, by the state's closed form where its
	 * capacitors and windings move it (D241); none where it gives nothing.
	 */
	private regulatorHeat(state: IState | undefined, part: string, begin: number, end: number): number {
		if (!state?.supplies || !state.placed || !state.amps || !state.modes) {
			return 0;
		}
		const index = this.placedIndex(state, 'regulator', part);
		const element = index >= 0 ? state.placed[index].element : undefined;
		if (!element || element.is !== 'regulator' || state.modes[index] === 'off') {
			return 0;
		}
		const watts = (t: number) => {
			const volt = this.voltOf(state, t);
			const amps = state.dynamics ? this.currentsAt(state, t)[index] : state.amps![index];
			const vin = volt(element.vin) ?? 0, vout = volt(element.vout) ?? 0, ground = volt(element.gnd) ?? 0;
			return (vin - vout) * amps + (vin - ground) * element.quiescent;
		};
		if (!state.dynamics) {
			return watts(begin) * (end - begin);
		}
		const shortest = baseHalfBoardStateShortest(state.dynamics.ways);
		return baseHalfBoardIntegral(watts, begin, end, Math.abs(watts(begin)) * (end - begin) * 1e-6 + 1e-12, shortest, 1);
	}

	/** The integral of the square of a diode's forward current between two times of a state, in A^2 s: by the state's closed form, to a tolerance (D240). */
	private forwardSquare(state: IState | undefined, part: string, begin: number, end: number, tolerance: number): number {
		if (!state?.supplies || !state.placed || !state.amps) {
			return 0;
		}
		const index = state.placed.findIndex(({ tag }) => tag.role === 'diode' && tag.part === part);
		if (index < 0) {
			return 0;
		}
		if (!state.dynamics) {
			const amps = Math.max(0, state.amps[index]);
			return amps * amps * (end - begin);
		}
		return baseHalfBoardIntegral(t => {
			const amps = Math.max(0, this.currentsAt(state, t)[index]);
			return amps * amps;
		}, begin, end, tolerance, baseHalfBoardStateShortest(state.dynamics.ways), 1);
	}

	/** Holds the second from a time to each diode's average forward current, its `amps`, by its mean over it, and begins the next (D211). */
	private meansHeld(from: number, findings: IBaseHalfBoardCurrentsFinding[]): void {
		for (const [part, mean] of this.diodeMeans) {
			const amps = mean.sum;
			mean.sum = 0;
			if (amps > 0 && (!mean.most || amps > mean.most.amps)) {
				mean.most = { amps, from };
			}
			const rated = this.diodes.get(part)?.amps;
			if (rated !== undefined && amps > rated * OVER) {
				this.find(findings, 'over rating', part, [], `${part} carries ${ampsText(amps)} on average over the second from ${from} s, above its rated ${ampsText(rated)}. A diode made for more, or less current through it, keeps it in its rating.`);
			}
		}
	}

	/** Holds the second from a time to each capacitor's ripple current, and begins the next (D206). */
	private rippleHeld(from: number, findings: IBaseHalfBoardCurrentsFinding[]): void {
		for (const { part, ripple } of this.rippled) {
			const rms = Math.sqrt(this.rippleSums.get(part) ?? 0);
			this.rippleSums.set(part, 0);
			if (rms > ripple * OVER) {
				this.find(findings, 'over rating', part, [], `${part} carries ${ampsText(rms)} rms over the second from ${from} s, above the ${ampsText(ripple)} ripple current it is rated for. A capacitor rated for more ripple, several side by side, or more resistance or inductance before it keeps it in its rating.`);
			}
		}
	}

	/**
	 * The end of the run (D206): each capacitor's ripple added to it, and the
	 * second it ends in held as a whole second, the rest of it carrying
	 * nothing. Answers what it found.
	 */
	ended(ran: number): IBaseHalfBoardCurrentsFinding[] {
		const findings: IBaseHalfBoardCurrentsFinding[] = [];
		if (!this.worked) {
			return findings;
		}
		// An avalanche that goes on at the end of the run, with what it took up to it (D211).
		if (this.current && this.avalancheEvents.size > 0) {
			this.avalancheTo(this.current, ran);
			for (const winding of [...this.avalancheEvents.keys()]) {
				this.avalancheEnds(winding, findings);
			}
		}
		// A pulse held by its I2t, to the end of the run (D240).
		this.surgeTo(this.current, ran, findings);
		// A regulator's junction, to the end of the run, and beside it where its mean heat over the run would take it (D241).
		this.junctionsTo(this.current, ran, findings);
		this.junctionsLast(ran);
		// A resistor's film, to the end of the run, and beside it a mean heat over the run above its rating (D242).
		this.filmsTo(this.current, ran, findings);
		this.filmsLast(ran);
		if (this.rippled.length === 0 && this.diodeMeans.size === 0) {
			return findings;
		}
		this.rippleTo(this.current, ran, findings);
		if (ran > Math.floor(ran)) {
			this.rippleHeld(Math.floor(ran), findings);
			this.meansHeld(Math.floor(ran), findings);
		}
		return findings;
	}

	/**
	 * Holds the peaks of a state at a moment of the run's own, with what its
	 * capacitors and windings carry then, to what each part takes in a pulse
	 * (D206): a pin of the chip to its absolute maximum, a diode to its
	 * `surge`, a MOSFET to its `pulse`; and says beside a diode or a MOSFET a
	 * current above its own `amps` that lasts longer than the width of its
	 * pulse.
	 */
	private ratePulses(state: IState, plan: IRecordPlan, placed: readonly IPlaced[], currents: readonly number[], at: number, findings: IBaseHalfBoardCurrentsFinding[]): void {
		for (let index = 0; index < placed.length; index++) {
			const { tag } = placed[index];
			if ((tag.role !== 'high' && tag.role !== 'low' && tag.role !== 'pull-up') || tag.pin === undefined) {
				continue;
			}
			const chip = this.drivers[plan.driverOf[index]]?.chip;
			const where = `${tag.part}.${tag.pin}`;
			const amps = Math.abs(currents[index]);
			if (chip && amps > chip.figures.pinAmpsMost * OVER && !this.said.has(`over|${where}`)) {
				this.find(findings, 'over rating', where, [where], this.pulseMessage(state, index, where, amps, at, `its absolute maximum of ${ampsText(chip.figures.pinAmpsMost)}`, chip.figures.pinAmpsMost, where));
			}
		}
		for (const index of plan.diodes) {
			const { tag } = placed[index];
			const diode = this.diodes.get(tag.part);
			const amps = Math.max(0, currents[index]);
			const surge = this.surges.rating(tag.part);
			if (surge && diode?.surge !== undefined) {
				// A surge given with its width is the heat of a half sine of that width: a pulse is held by its I2t over the width from
				// where it begins, and a peak above the surge is no finding, said beside the diode (D240).
				this.surges.moment(tag.part, amps, at);
				if (amps > diode.surge * OVER) {
					this.say(tag.part, 'surge|peak', `At ${seconds(at)} s it carries ${ampsText(amps)} forward, above its surge current of ${ampsText(diode.surge)}: its data sheet gives that peak for a single half sine of ${microseconds(surge.width)}, whose heat, ${squareText(surge.square)}, a pulse of up to that width is held to, not its peak.`, true);
				}
			} else if (diode?.surge !== undefined && amps > diode.surge * OVER && !this.said.has(plan.overs[index])) {
				const width = diode.surgeSeconds !== undefined ? ` for ${figure(diode.surgeSeconds * 1000)} ms` : '';
				this.find(findings, 'over rating', tag.part, [], this.pulseMessage(state, index, `${tag.part}`, amps, at, `its surge current of ${ampsText(diode.surge)}${width}`, diode.surge, undefined, ' forward'));
			}
			this.pulseWidth(tag.part, amps, diode?.amps, diode?.surgeSeconds, at, 'surge');
		}
		// A supply by its own figure of a pulse, at a moment (D211).
		for (const part of this.supplies) {
			const figures = this.electrical.parts.get(part.name);
			if (figures?.is !== 'supply' || figures.pulse === undefined) {
				continue;
			}
			let amps = 0;
			placed.forEach(({ element, tag }, index) => {
				if (tag.role === 'supply' && tag.part === part.name && element.is === 'source' && element.volts > 0) {
					amps += currents[index];
				}
			});
			if (Math.abs(amps) > figures.pulse * OVER && !this.said.has(`over|${part.name}`)) {
				// Where its lead is carried, its peak is the board's capacitors charging through it (D211).
				const lead = state.dynamics?.windings.some((winding, m) => winding.lead && winding.part === part.name && state.dynamics!.ways.carried[m] === 1);
				this.find(findings, 'over rating', part.name, [], `${part.name} gives ${ampsText(Math.abs(amps))} at ${seconds(at)} s${lead ? ' as the board\'s capacitors charge through its lead' : ''}, above the ${ampsText(figures.pulse)} it gives in a pulse${figures.pulseSeconds !== undefined ? ` of ${microseconds(figures.pulseSeconds)}` : ''}. Less capacitance where it charges at once, more resistance before it, or a load switch with a slow start keeps it within it.`);
			}
			this.pulseWidth(part.name, Math.abs(amps), figures.amps, figures.pulseSeconds, at, 'pulse');
		}
		// A MOSFET by its drain's current, its channel's less its body diode's (D211).
		plan.mosfetElements.forEach(({ part, channel, body }, place) => {
			if (channel < 0 && body < 0) {
				return;
			}
			const mosfet = this.actuated.mosfets[place];
			const amps = Math.abs((channel >= 0 ? currents[channel] : 0) - (body >= 0 ? currents[body] : 0));
			if (mosfet.pulse !== undefined && amps > mosfet.pulse * OVER && !this.said.has(`over|${part}`)) {
				const width = mosfet.pulseSeconds !== undefined ? ` for ${figure(mosfet.pulseSeconds * 1e6)} \u00b5s` : '';
				this.find(findings, 'over rating', part, [], this.pulseMessage(state, channel >= 0 ? channel : body, part, amps, at, `its pulsed drain current of ${ampsText(mosfet.pulse)}${width}`, mosfet.pulse, undefined));
			}
			this.pulseWidth(part, amps, mosfet.amps, mosfet.pulseSeconds, at, 'pulse');
		});
	}

	/**
	 * What is said of a part above what it takes in a pulse (D206): its peak,
	 * when, the capacitor whose charge or the winding whose change carries the
	 * most of it then, the figure, and the fix: the resistance that holds the
	 * peak of that capacitor's way at the figure, beside its own.
	 */
	private pulseMessage(state: IState, index: number, who: string, amps: number, at: number, rating: string, most: number, pin: string | undefined, way = ''): string {
		const dynamics = state.dynamics;
		let by: { readonly member: number; readonly amps: number } | undefined;
		if (dynamics) {
			const { drive } = this.stateAt(state, at);
			for (let member = 0; member < drive.length; member++) {
				const answer = dynamics.ways.amps[member];
				const carries = answer ? Math.abs(answer[index] * drive[member]) : 0;
				if (carries > (by?.amps ?? 0)) {
					by = { member, amps: carries };
				}
			}
		}
		const nu = this.units.length;
		const capacitor = by && by.member < nu ? this.capacitors[this.units[by.member].members[0].index].part : undefined;
		const winding = by && by.member >= nu ? this.windingParts[by.member - nu].part.name : undefined;
		const as = capacitor ? ` as ${capacitor} charges` : winding ? ` as the current of ${winding} changes` : '';
		const ohms = capacitor && dynamics ? baseHalfBoardStateImpedance(dynamics.ways, by!.member) : undefined;
		const needed = ohms !== undefined ? upToTwoFigures(ohms * (amps / most - 1)) : 0;
		const fix = capacitor && needed > 0
			? pin ? `A resistor of at least ${needed} ohms between ${pin} and ${capacitor} keeps it within it.` : `A resistance of at least ${needed} ohms more in the way of ${capacitor}, or a smaller capacitor, keeps it within it.`
			: 'Less current in the pulse keeps it within it.';
		return `${who} carries ${ampsText(amps)}${way} at ${seconds(at)} s${as}, above ${rating}. ${fix}`;
	}

	/**
	 * Says beside a part a current above its own `amps` that has lasted
	 * longer than the width its pulse is given for, by the run's moments: its
	 * data sheet gives nothing for such a pulse (D206).
	 */
	private pulseWidth(part: string, amps: number, rated: number | undefined, width: number | undefined, at: number, field: string): void {
		if (rated === undefined || width === undefined) {
			return;
		}
		if (!(amps > rated * OVER)) {
			this.pulseSince.delete(part);
			return;
		}
		const since = this.pulseSince.get(part);
		if (since === undefined) {
			this.pulseSince.set(part, at);
		} else if (at - since > width * OVER) {
			this.say(part, `pulse|${field}`, `From ${seconds(since)} s it carries more than its ${ampsText(rated)} for longer than the ${figure(width * 1000)} ms its "${field}" is given for: its data sheet gives nothing for such a pulse.`, true);
		}
	}

	/**
	 * A winding's avalanche begins where its way opens onto a MOSFET's
	 * breakdown (D211), and goes on through the states the run enters while
	 * its current goes that way: one that is already going on goes on.
	 */
	private avalancheFrom(winding: string, way: IBaseHalfBoardFreewheelWay, from: number, at: number, holds: boolean, findings: IBaseHalfBoardCurrentsFinding[]): void {
		const carrier = way.carriers?.find(each => each.kind === 'avalanche');
		const going = this.avalancheEvents.get(winding);
		if (going && carrier && going.part === carrier.part) {
			return;
		}
		this.avalancheEnds(winding, findings);
		if (carrier && carrier.volts !== undefined && from !== 0) {
			this.avalancheEvents.set(winding, { part: carrier.part, volts: carrier.volts, at, amps: Math.abs(from), energy: 0, holds });
		}
	}

	/**
	 * The energy each avalanche that goes on takes over the span of the state
	 * the run is in up to a time (D211): the MOSFET's breakdown voltage times
	 * the charge the winding carries through it over that span, worked out
	 * exactly on the way's pieces. It goes into the MOSFET's heat as it is
	 * taken, at the rate of its wave.
	 */
	private avalancheTo(state: IState, at: number): void {
		const dynamics = state.dynamics;
		if (!dynamics || this.avalancheEvents.size === 0 || !(at > this.statesAt)) {
			return;
		}
		const nu = this.units.length;
		dynamics.windings.forEach((winding, m) => {
			const event = this.avalancheEvents.get(winding.part);
			const freewheel = dynamics.freewheels[m];
			if (!event || !freewheel) {
				return;
			}
			const energy = event.volts * Math.abs(baseHalfBoardFreewheelAfter(this.stateFrom[nu + m], freewheel, at - this.statesAt).charge);
			event.energy += energy;
			this.mosfetHeat?.avalanche(event.part, energy);
		});
	}

	/**
	 * An avalanche ends (D211): the energy it gave the MOSFET from the
	 * winding's turn-off is held to the MOSFET's `avalanche`, its data sheet's
	 * single-pulse avalanche energy; a MOSFET that gives none is over its
	 * rating at its first. Its most is said beside it.
	 */
	private avalancheEnds(winding: string, findings: IBaseHalfBoardCurrentsFinding[]): void {
		const event = this.avalancheEvents.get(winding);
		if (!event) {
			return;
		}
		this.avalancheEvents.delete(winding);
		const { part, volts, at, amps, energy } = event;
		if (!(energy > 0)) {
			return;
		}
		const most = this.avalanches.get(part);
		if (!most || energy > most.energy) {
			this.avalanches.set(part, { energy, at, winding, amps, volts });
		}
		if (!event.holds) {
			return;
		}
		const model = this.circuit.parts.find(each => each.name === part)?.model;
		const rated = model?.is === 'mosfet' ? model.avalanche : undefined;
		const taken = `${part} takes the energy of ${winding}'s winding in avalanche at ${seconds(at)} s: ${joulesText(energy)} at its ${voltsText(volts)} from ${ampsText(amps)}`;
		const fix = `A diode across ${winding}, its cathode on the side of its supply, carries the current on instead.`;
		if (rated === undefined) {
			this.find(findings, 'over rating', part, [], `${taken}, with no avalanche energy of its own to hold it, and its drain passes its absolute maximum. ${fix}`);
		} else if (energy > rated * OVER) {
			this.find(findings, 'over rating', part, [], `${taken}, above the ${joulesText(rated)} of its "avalanche". ${fix}`);
		}
	}

	/** The regulators found above their rated current for good, beside which no note says their most was a moment's (D211). */
	private readonly regulatorsOver = new Set<string>();

	/** Each winding's avalanche that goes on, through the MOSFET whose breakdown it opened onto, from its turn-off (D211). */
	private readonly avalancheEvents = new Map<string, { readonly part: string; readonly volts: number; readonly at: number; readonly amps: number; energy: number; readonly holds: boolean }>();

	/** The MOSFETs a winding's current may go on through in avalanche, whose figures of it the report says (D211). */
	get avalanching(): ReadonlySet<string> {
		return this.mayAvalanche;
	}
	private readonly mayAvalanche = new Set<string>();
	/** The supplies whose lead a capacitor shares a way with in a state of the run, whose figures of it the report says (D211). */
	get leads(): ReadonlySet<string> {
		return this.leading;
	}
	private readonly leading = new Set<string>();

	/** The most energy each MOSFET took in one avalanche, and when (D211). */
	private readonly avalanches = new Map<string, { readonly energy: number; readonly at: number; readonly winding: string; readonly amps: number; readonly volts: number }>();

	/** Each supply's most current where its lead turned it, as a moment of the run's own: when, and its width above half of it (D211). */
	private readonly leadPulses = new Map<string, { readonly amps: number; readonly at: number; readonly width: number | undefined }>();

	/**
	 * The width of a supply's current at a moment where its lead turns it, and
	 * it is its most so far (D211): the time from where it rose past half of
	 * it to where it falls back, sought as crossings of the lead's own current,
	 * kept for the report.
	 */
	private leadPulse(state: IState, at: number): void {
		const dynamics = state.dynamics!;
		const time = at - this.statesAt;
		let x: Float64Array | undefined;
		for (const [part, members] of this.leadsOf(dynamics)) {
			if (this.most.get(part)?.at !== at) {
				continue;
			}
			const sum = this.leadSum(dynamics, members);
			if (!sum.weights) {
				continue;
			}
			// A supply's current is that of its leads together, one in the row of each of its pins above 0 V.
			const now = x ??= this.stateAt(state, at).x;
			const value = members.reduce((total, member) => total + now[member], 0);
			let width: number | undefined;
			if (value !== 0) {
				const restOf = sum.rest - value / 2;
				const fell = baseHalfBoardStateCrossing(dynamics.ways, dynamics.rest, this.stateFrom, restOf, sum.weights, 0, time, time + 1);
				let rose = 0;
				for (let step = 0, k = 0; k < 8; k++) {
					const found = baseHalfBoardStateCrossing(dynamics.ways, dynamics.rest, this.stateFrom, restOf, sum.weights, 0, step, time);
					if (found === undefined || found >= time) {
						break;
					}
					rose = found;
					step = found;
				}
				width = fell !== undefined ? fell - rose : undefined;
			}
			this.leadPulses.set(part, { amps: Math.abs(value), at, width });
		}
	}

	/** The members of each supply's leads in a state, by the supply, worked out once for each (D211). */
	private leadsOf(dynamics: NonNullable<IState['dynamics']>): ReadonlyMap<string, readonly number[]> {
		let leads = this.leadsByDynamics.get(dynamics);
		if (!leads) {
			const nu = this.units.length;
			const found = new Map<string, number[]>();
			dynamics.windings.forEach((winding, m) => {
				if (winding.lead) {
					found.set(winding.part, [...found.get(winding.part) ?? [], nu + m]);
				}
			});
			leads = found;
			this.leadsByDynamics.set(dynamics, leads);
		}
		return leads;
	}
	private readonly leadsByDynamics = new WeakMap<NonNullable<IState['dynamics']>, ReadonlyMap<string, readonly number[]>>();

	/**
	 * The sum of a supply's leads' currents as the state's members carry it
	 * (D211): its rest, and its weight on each member's drive, from the leads
	 * that are carried in a group; nothing for the weights where none is.
	 */
	private leadSum(dynamics: NonNullable<IState['dynamics']>, members: readonly number[]): { readonly rest: number; readonly weights: Float64Array | undefined } {
		const nu = this.units.length;
		let rest = 0;
		let weights: Float64Array | undefined;
		for (const member of members) {
			rest += dynamics.rest[member];
			const own = dynamics.ways.carried[member - nu] && dynamics.ways.groupOf[member] >= 0 ? baseHalfBoardStateMemberWeights(dynamics.ways, member) : undefined;
			if (own) {
				weights ??= new Float64Array(own.length);
				for (let k = 0; k < own.length; k++) {
					weights[k] += own[k];
				}
			}
		}
		return { rest, weights };
	}

	/** From now until `settle`, what each state the run enters says may be taken back (D187). */
	hold(): void {
		this.holding = { said: [], notes: [], pinNotes: [] };
	}

	/**
	 * Whether the states entered since `hold` lasted: where they did not, as
	 * one that a change of power at the same moment ended, what they found
	 * and said is taken back, so that a state the run is in for a time says
	 * it (D187).
	 */
	settle(lasted: boolean): void {
		const held = this.holding;
		this.holding = undefined;
		if (!held || lasted) {
			return;
		}
		for (const key of held.said) {
			this.said.delete(key);
		}
		for (const part of held.notes.reverse()) {
			const notes = this.notes.get(part);
			notes?.pop();
			if (notes?.length === 0) {
				this.notes.delete(part);
			}
		}
		for (const [part, pin] of held.pinNotes) {
			this.pinNotes.get(part)?.delete(pin);
		}
	}

	/**
	 * Follows the windings of the state the run is in to a time: what each
	 * carried since it was last followed, for its motor's mean current and
	 * each actuator's charge, and what a winding on a bridge's diodes gives
	 * back to its rail. At a moment of the run's own, what each part carries
	 * then is taken for its most and held to its ratings, and each
	 * capacitor's ripple is added to it (D187, D204, D206).
	 */
	private advance(at: number, natural: boolean, findings: IBaseHalfBoardCurrentsFinding[]): void {
		const state = this.current;
		const time = at - this.windingAt;
		this.carryTo(at);
		// A diode's pulse held by its I2t (D240), and a regulator's junction (D241), to this moment of the run's own.
		if (natural) {
			this.surgeTo(state, at, findings);
			this.junctionsTo(state, at, findings);
			this.filmsTo(state, at, findings);
		}
		const dynamics = state?.dynamics;
		if (dynamics && state.placed) {
			if (time > 0 && dynamics.windings.length > 0) {
				const nu = this.units.length;
				const begin = this.windingAt - this.statesAt, end = at - this.statesAt;
				let integral: Float64Array | undefined;
				dynamics.windings.forEach((winding, m) => {
					const freewheel = dynamics.freewheels[m];
					let charge: number;
					if (freewheel) {
						// On its diodes: what it carries is its own, and of no part of the state's solve (D195). Through a bridge's diodes it
						// goes into the supply of the bridge's rail, against the supply's own current.
						const from = this.stateFrom[nu + m];
						const before = baseHalfBoardFreewheelAfter(from, freewheel, begin), after = baseHalfBoardFreewheelAfter(from, freewheel, end);
						charge = after.charge - before.charge;
						const returns = after.way?.returns;
						const supply = returns !== undefined ? this.supplies.findIndex(part => part.name === returns) : -1;
						if (supply >= 0) {
							this.charge[supply] -= Math.abs(charge);
						}
						// Through an avalanche or a clamp whose way closes through a supply's rail, the supply gives it (D211).
						const draws = after.way?.draws;
						const giver = draws !== undefined ? this.supplies.findIndex(part => part.name === draws) : -1;
						if (giver >= 0) {
							this.charge[giver] += Math.abs(charge);
						}
					} else if (dynamics.ways.carried[m]) {
						integral ??= baseHalfBoardStateIntegral(dynamics.ways, dynamics.rest, this.stateFrom, begin, end);
						charge = integral[nu + m];
					} else {
						charge = this.stateFrom[nu + m] * (end - begin);
					}
					this.partCharge.set(winding.part, (this.partCharge.get(winding.part) ?? 0) + charge);
					this.windingSum.set(winding.part, (this.windingSum.get(winding.part) ?? 0) + charge);
				});
			}
			if (natural) {
				this.rippleTo(state, at, findings);
				this.record(state, this.currentsAt(state, at), at, findings, true);
			}
		}
		if (time > 0) {
			this.windingAt = at;
		}
	}

	/**
	 * Adds what each part carried from the start of the stretch to a time: in
	 * a state whose capacitors and windings move its currents, its mean over
	 * the stretch by the state's own exponential, and otherwise what it
	 * carries in the state (D248). A new stretch starts there.
	 */
	private carryTo(at: number): void {
		const time = at - this.carriedAt;
		if (this.carrying && time > 0) {
			for (const [part, amps] of this.ampsOver(this.carriedAt, at) ?? this.carrying) {
				this.carried.set(part, (this.carried.get(part) ?? 0) + amps * time);
			}
			this.carriedTime += time;
		}
		this.carriedAt = Math.max(this.carriedAt, at);
	}

	/**
	 * What each part that carries carried from the start of the run to a
	 * time, in ampere-seconds, and the time of the states that were worked
	 * out up to it: the size of the difference of two over their time is the
	 * mean current of each part between them, as a meter in its way reads it
	 * (docs/specs/schematic.md, "A run in the schematic", D194, D248). Each
	 * part's charge has its sign. They are added up from the first time they
	 * are asked for. Nothing where no state was worked out.
	 */
	carriedTo(at: number): { readonly time: number; readonly charge: ReadonlyMap<string, number> } | undefined {
		if (!this.worked) {
			return undefined;
		}
		this.advance(at, false, []);
		if (!this.carriedAsked) {
			// Asked the first time: added up from here on.
			this.carriedAsked = true;
			this.carriedAt = at;
			this.carrying = this.ampsNow();
		}
		return { time: this.carriedTime, charge: this.carried };
	}

	/** The names of the supplies, in the order their charges are counted. */
	get supplyNames(): readonly string[] {
		return this.supplies.map(part => part.name);
	}

	/** The MOSFETs that conduct by the voltages of their gates in the state the run is in, where it is worked out (D187). */
	conducting(): ReadonlySet<string> | undefined {
		return this.current?.supplies ? this.current.conducting : undefined;
	}

	/** The regulators that give in the state the run is in, where it is worked out: what the levels follow (D211). */
	giving(): ReadonlySet<string> | undefined {
		const state = this.current && this.ownState(this.current);
		if (!state?.supplies || !state.placed || !state.modes) {
			return undefined;
		}
		let giving = this.givingOf.get(state);
		if (!giving) {
			const found = new Set<string>();
			state.placed.forEach(({ element, tag }, index) => {
				if (tag.role === 'regulator' && element.is === 'regulator' && state.modes![index] !== 'off') {
					found.add(tag.part);
				}
			});
			giving = found;
			this.givingOf.set(state, giving);
		}
		return giving;
	}

	/** The regulators that give in each state, worked out when first asked (D211). */
	private readonly givingOf = new WeakMap<IState, ReadonlySet<string>>();

	/** Whether the state the run is in is worked out: its voltages are the circuit's, by which a part has power (D211). */
	get worksNow(): boolean {
		return this.current?.supplies !== undefined;
	}

	/**
	 * The first moment after `at`, up to `until`, at which a sum of node
	 * voltages of the state the run is in, each node with its weight, reaches
	 * `level`, as its capacitors and windings carry it there (D204, D206):
	 * nothing where nothing carries it, or it does not reach it. The run makes
	 * a moment of its own there, at which a pin reads its net again.
	 */
	crossing(of: readonly (readonly [string, number])[], level: number, at: number, until: number): number | undefined {
		const state = this.current;
		if (!state?.supplies || !state.dynamics) {
			return undefined;
		}
		const ways = state.dynamics.ways;
		let rest = 0;
		const weights = new Float64Array(this.stateFrom.length);
		for (const [node, weight] of of) {
			const value = state.volts.get(node);
			if (value === undefined) {
				return undefined;
			}
			rest += weight * value;
			const place = ways.nodes.get(node);
			if (place === undefined) {
				continue;
			}
			for (let member = 0; member < weights.length; member++) {
				const volts = ways.volts[member];
				if (volts) {
					weights[member] += weight * volts[place];
				}
			}
		}
		// Not sought where the sum's rest lies on the side it is on now, farther from the level than its members can move it (D211).
		const { x, drive } = this.stateAt(state, at);
		let now = rest;
		for (let member = 0; member < drive.length; member++) {
			now += weights[member] * drive[member];
		}
		const side = Math.sign(now - level);
		if (side !== 0 && Math.sign(rest - level) === side && Math.abs(rest - level) > baseHalfBoardStateBound(ways, state.dynamics.rest, x, weights)) {
			return undefined;
		}
		const time = baseHalfBoardStateCrossing(ways, state.dynamics.rest, this.stateFrom, rest, weights, level, Math.max(0, at - this.statesAt), until - this.statesAt);
		return time === undefined ? undefined : this.statesAt + time;
	}

	/** The voltage of a node at rest in the state the run is in: with its capacitors carrying nothing and its windings at rest (D204). */
	restVolts(node: string): number | undefined {
		return this.current?.supplies ? this.ownState(this.current).volts.get(node) : undefined;
	}

	/** Whether the capacitors and windings of the state the run is in carry the voltage of a node: what one carries changes it (D204, D206). */
	moved(node: string): boolean {
		const state = this.current;
		const ways = state?.supplies ? state.dynamics?.ways : undefined;
		if (!ways) {
			return false;
		}
		let moved = this.movedByWays.get(ways);
		if (!moved) {
			const found = new Set<string>();
			for (const [name, place] of ways.nodes) {
				if (ways.groups.some(group => [...group.members].some(member => Math.abs(ways.volts[member]?.[place] ?? 0) > 1e-12))) {
					found.add(name);
				}
			}
			moved = found;
			this.movedByWays.set(ways, moved);
		}
		return moved.has(node);
	}

	/** Whether the board has capacitors or windings, whose state the run follows and by which a net's voltage moves within a state (D204, D206). */
	get charges(): boolean {
		return this.units.length > 0 || this.windingParts.some(winding => winding.role !== 'supply');
	}

	/** The current of a motor's winding now, from its pin 1 to its pin 2: where its state is worked out, the winding's; otherwise its current at rest (D187, D206). */
	windingAmps(part: string): number | undefined {
		const state = this.current;
		const place = this.windingParts.findIndex(winding => winding.part.name === part);
		return state?.dynamics && place >= 0 ? this.stateAt(state, this.windingAt).x[this.units.length + place] : this.motorAmps(part);
	}

	/** Whether a battery's voltage follows the charge it gives, which the run follows in its steps (D243). */
	get batteries(): boolean {
		return this.worked && this.cells.length > 0;
	}

	/**
	 * Each battery's share of its full voltage at a moment, by what it had
	 * given at the start and what it gave since, its current through the
	 * states and what the capacitors and windings took (D243): by its name
	 * among the values of a state. Nothing of the run moves to ask it.
	 */
	private batteryShares(at: number): Map<string, number> {
		const shares = new Map<string, number>();
		const state = this.current;
		const pending = state?.supplies ? Math.max(0, at - this.since) : 0;
		const supplies = this.charge.map((charge, index) => charge + (state?.supplies?.[index] ?? 0) * pending);
		if (state?.dynamics && at > this.statesAt) {
			this.chargeTaken(state, this.movedTo(state, at), supplies);
		}
		for (const cell of this.cells) {
			const given = cell.given + supplies[cell.index] * BASEHALF_BOARD_MILLIAMPERE_HOURS;
			shares.set(`${cell.part}${BASEHALF_BOARD_BATTERY_SHARE}`, baseHalfBoardBatteryShare(cell.curve, given, cell.highest));
		}
		return shares;
	}

	/**
	 * What each supply and an actuator carried from the start of the run to
	 * a moment of the run's own, in ampere-seconds: the charge of a stretch
	 * is the difference of two, by which its mean current is worked out
	 * (docs/specs/world-running.md, "In a board's report", D187).
	 */
	chargesOf(part: string, at: number): { readonly own: number | undefined; readonly supplies: readonly number[] } {
		this.advance(at, false, []);
		const state = this.current;
		const pending = state?.supplies ? Math.max(0, at - this.since) : 0;
		const own = this.partCharge.get(part), drawn = state?.drawn?.get(part);
		const supplies = this.charge.map((charge, index) => charge + (state?.supplies?.[index] ?? 0) * pending);
		// And what the supplies gave for what the capacitors and windings took since the state began (D204, D206).
		if (state?.dynamics) {
			this.chargeTaken(state, this.movedTo(state, at), supplies);
		}
		return { own: drawn !== undefined ? (own ?? 0) + drawn * pending : own, supplies };
	}

	/**
	 * The voltage across a motor in the state the run is in, from its pin 1 to
	 * its pin 2: nothing where it carries no current, or the state is not
	 * worked out. Where its board has windings and `at` is given, the voltage
	 * of its turning and its winding's mean current since its motor was last
	 * followed to `at`, over its winding: what turns it is the current that
	 * flows (D187).
	 */
	motor(part: string, at?: number): number | undefined {
		const state = this.current;
		const motor = state?.motors?.get(part);
		const dynamics = state?.dynamics;
		const place = this.windingParts.findIndex(winding => winding.part.name === part);
		const freewheel = place >= 0 ? dynamics?.freewheels[place] : undefined;
		if (!dynamics || place < 0 || at === undefined || (!motor && !freewheel)) {
			return motor && Math.abs(motor.amps) >= 1e-9 ? motor.volts : undefined;
		}
		this.advance(at, false, []);
		const time = at - this.sumFrom;
		const mean = time > 0 ? (this.windingSum.get(part) ?? 0) / time : this.stateAt(state, this.windingAt).x[this.units.length + place];
		const ohms = this.windingParts[place].ohms;
		if (!motor || (!dynamics.ways.carried[place] && Math.abs(motor.amps) < 1e-9)) {
			// An open way carries nothing; but a winding's current that goes on through diodes there turns its motor as any other
			// current does (D195): its turning and what its winding carried.
			return freewheel && mean !== 0 ? freewheel.turning + ohms * mean : undefined;
		}
		return motor.volts - ohms * motor.amps + ohms * mean;
	}

	/** The motors were followed to a moment: what their windings carry is summed from then on. */
	followed(at: number): void {
		this.advance(at, false, []);
		this.windingSum.clear();
		this.sumFrom = at;
	}

	/** The current a motor carries in the state the run is in, from its pin 1 to its pin 2. */
	motorAmps(part: string): number | undefined {
		return this.current?.motors?.get(part)?.amps;
	}

	/** The power of a heater in the state the run is in, in watts: nothing where the state is not worked out. */
	heater(part: string): number | undefined {
		return this.current?.heaters?.get(part);
	}

	/** How many states were worked out so far. */
	get solved(): number {
		return this.workedStates;
	}

	/**
	 * The voltage of a node of a pin of the chip in the state the run is in:
	 * nothing where no source reaches it, or the state is not worked out.
	 * With its capacitors and windings at `at`, or at the moment the run was
	 * last at (D204, D206).
	 */
	volts(node: string, at?: number): number | undefined {
		const state = this.current;
		if (!state?.supplies) {
			return undefined;
		}
		const rest = state.volts.get(node);
		// Worked out to a thousand-millionth of a volt, as the solve works a voltage out.
		return rest === undefined || !state.dynamics ? rest : Math.round((rest + this.movedVolts(state, node, at ?? this.windingAt)) * 1e9) / 1e9;
	}

	/**
	 * What a capacitor of the chip's own, its ADC's sample-and-hold, holds after
	 * it was joined to `node` through its series resistance for `time` seconds
	 * from `from`, its voltage over `ground` (D246): one more member of the
	 * state the run is in, carried with the board's capacitors and windings as
	 * they stand at `at`, by their one exponential (D204, D206); with the
	 * resistance of the source it charged from, the node's way at rest with
	 * every source at 0 and the capacitors carrying nothing. Nothing where no
	 * source reaches the node or the ground, or the state is not worked out.
	 * What it takes from the board's capacitors stays with them.
	 */
	sampled(node: string, ground: string, hold: { readonly farads: number; readonly ohms: number }, from: number, time: number, at: number): { readonly volts: number; readonly ohms: number } | undefined {
		const state = this.current;
		const solution = state?.solution;
		if (!state?.supplies || !state.placed || !solution || solution.volts.get(node) === undefined || solution.volts.get(ground) === undefined) {
			return undefined;
		}
		const dynamics = state.dynamics;
		const units = dynamics ? this.units : [];
		const windings = dynamics?.windings ?? [];
		const all: IBaseHalfBoardCapacitorUnit[] = [...units, { a: node, b: ground, farads: hold.farads, ohms: hold.ohms, members: [] }];
		// Its ways depend on the structure of the solve and its pieces, and on where it is joined, not on the values of the sources.
		const plan = solution.plan ?? solution;
		let kept = this.samplingWays.get(plan);
		if (!kept) {
			kept = new Map();
			this.samplingWays.set(plan, kept);
		}
		const key = `${node}\u0000${ground}\u0000${hold.farads}\u0000${hold.ohms}`;
		let ways = kept.get(key);
		if (ways === undefined) {
			ways = baseHalfBoardStateWays(all, windings, state.placed.map(each => each.element), solution) ?? null;
			kept.set(key, ways);
		}
		if (!ways) {
			return undefined;
		}
		const nu = units.length;
		const rest = baseHalfBoardStateRest(all, windings, solution);
		const start = new Float64Array(rest.length);
		if (dynamics) {
			const { x } = this.stateAt(state, Math.max(at, this.statesAt));
			for (let k = 0; k < nu; k++) {
				start[k] = x[k];
			}
			for (let m = 0; m < windings.length; m++) {
				start[nu + 1 + m] = x[nu + m];
			}
		}
		start[nu] = from;
		const after = baseHalfBoardStateAfter(ways, rest, start, time);
		const impedance = baseHalfBoardStateImpedance(ways, nu);
		return { volts: Math.round(after.x[nu] * 1e9) / 1e9, ohms: impedance === undefined ? 0 : Math.max(0, impedance - hold.ohms) };
	}
	private readonly samplingWays = new WeakMap<object, Map<string, IBaseHalfBoardStateWays | null>>();

	/** Whether two nodes are in one island of the state the run is in, over one reference (D234). */
	joined(one: string, other: string): boolean {
		return this.current?.volts.same(one, other) ?? false;
	}

	/**
	 * The lights the state the run is in lights by their current, each that
	 * carries 1 mA or more (docs/specs/board-running.md, "A light that is
	 * lit"): nothing where the state is not worked out, whose lights are
	 * those its levels light.
	 */
	lit(): ReadonlySet<string> | undefined {
		const state = this.current;
		if (!state?.supplies) {
			return undefined;
		}
		// Within a state a capacitor or a winding moves a light's current, and a phase has its own pieces: a light is lit by its current
		// at the moment (D211).
		if (!state.dynamics || !state.placed || (this.ownState(state) === state && !this.lightsMoved(state))) {
			return state.lit;
		}
		const currents = this.currentsAt(state, this.windingAt, 'carried');
		const lit = new Set<string>();
		state.placed.forEach(({ tag }, index) => {
			if (tag.role === 'light' && currents[index] >= BASEHALF_BOARD_LIGHT_LIT * (1 - 1e-9)) {
				lit.add(tag.part);
			}
		});
		return lit;
	}

	/** Whether the capacitors and windings of a state move the current of a light of it (D211). */
	private lightsMoved(state: IState): boolean {
		let moved = this.lightsMovedBy.get(state);
		if (moved === undefined) {
			const ways = state.dynamics!.ways;
			moved = state.placed!.some(({ tag }, index) => tag.role === 'light' && ways.groups.some(group => [...group.members].some(member => Math.abs(ways.amps[member]?.[index] ?? 0) > 1e-12)));
			this.lightsMovedBy.set(state, moved);
		}
		return moved;
	}
	private readonly lightsMovedBy = new WeakMap<IState, boolean>();

	/**
	 * The current each part that carries has in the state the run is in, as
	 * its record would take it now, with a motor's winding as it is now:
	 * nothing where the state is not worked out (D194).
	 */
	private ampsNow(): ReadonlyMap<string, number> | undefined {
		const state = this.current;
		if (!state?.supplies || !state.structure || !state.placed || !state.amps || !state.modes) {
			return undefined;
		}
		const carried = state.dynamics ? this.stateAt(state, this.windingAt) : undefined;
		return this.ampsWith(state, carried ? this.currentsWith(state, carried, 'all') : state.amps, carried, this.windingAt);
	}

	/**
	 * The mean current of each part that carries from one time to another
	 * within the state the run is in, where its capacitors and windings move
	 * its currents (D248): each element's current is its rest and its answer
	 * to the members' drives, a winding's own on its way, so its mean is its
	 * rest and its answer to their means over the span; a winding on its
	 * diodes carries its own charge over the span. Each part's is its mean with
	 * its sign, as `carry` gives it signed. Nothing where the state has no
	 * capacitors or windings, whose currents stand still.
	 */
	private ampsOver(from: number, to: number): ReadonlyMap<string, number> | undefined {
		const state = this.current;
		const dynamics = state?.dynamics;
		if (!dynamics || !state.supplies || !state.structure || !state.placed || !state.amps || !state.modes) {
			return undefined;
		}
		const begin = Math.max(0, from - this.statesAt), end = to - this.statesAt;
		const mean = baseHalfBoardStateMean(dynamics.ways, dynamics.rest, this.stateFrom, begin, end);
		const nu = this.units.length;
		dynamics.freewheels.forEach((freewheel, m) => {
			if (freewheel && end > begin) {
				const start = this.stateFrom[nu + m];
				mean.x[nu + m] = (baseHalfBoardFreewheelAfter(start, freewheel, end).charge - baseHalfBoardFreewheelAfter(start, freewheel, begin).charge) / (end - begin);
			}
		});
		return this.ampsWith(state, this.currentsWith(state, mean, 'all'), mean, from);
	}

	/**
	 * The current of each part that carries with its elements' currents as
	 * given, with its sign as `carry` gives it signed (D248), and its
	 * capacitors' members and drives: each capacitor's own with its leakage
	 * (D204), and a supply's less what a winding on a bridge's
	 * diodes gives back into its rail, or with what it gives through a
	 * clamp whose way closes through it, as its charge has them (D211).
	 */
	private ampsWith(state: IState, currents: readonly number[], carried: { readonly x: Float64Array; readonly drive: Float64Array } | undefined, at: number): Map<string, number> {
		const plan = this.recordPlanOf(state.structure!);
		this.carry(plan, state.placed!, currents, this.voltOf(state, at), state.modes!, true);
		const amps = new Map<string, number>();
		for (let slot = 0; slot < plan.parts.length; slot++) {
			if (plan.set[slot]) {
				amps.set(plan.parts[slot], plan.amps[slot]);
			}
		}
		const dynamics = state.dynamics;
		if (!dynamics || !carried) {
			return amps;
		}
		if (this.units.length > 0) {
			const leaks = this.leaksOf(state.structure!, state.placed!);
			this.units.forEach((unit, place) => {
				for (const member of unit.members) {
					const part = this.capacitors[member.index].part;
					const leak = leaks.get(part);
					amps.set(part, member.sign * member.share * carried.drive[place] + (leak !== undefined ? currents[leak] : 0));
				}
			});
		}
		const nu = this.units.length;
		dynamics.freewheels.forEach((freewheel, m) => {
			const way = freewheel ? this.freewheelWayNow(freewheel, m) : undefined;
			const size = Math.abs(carried.x[nu + m]);
			if (!way || size === 0) {
				return;
			}
			if (way.returns !== undefined && amps.has(way.returns)) {
				amps.set(way.returns, amps.get(way.returns)! - size);
			}
			if (way.draws !== undefined && amps.has(way.draws)) {
				amps.set(way.draws, amps.get(way.draws)! + size);
			}
		});
		return amps;
	}

	/**
	 * The power of each part in the state the run is in, at rest
	 * (docs/specs/board-running.md, "Power in is power out", D197): by its
	 * elements, each the power its voltages and currents give it, a supply's
	 * cells or a motor's turning apart from what it loses in its own
	 * resistance: nothing where the state is not worked out. What the
	 * supplies give is what the parts deliver and lose, as Kirchhoff's two
	 * laws make it, for every element of every part is counted.
	 */
	power(): ReadonlyMap<string, IBaseHalfBoardPartPower> | undefined {
		const state = this.current;
		if (!state?.supplies || !state.placed || !state.amps || !state.modes) {
			return undefined;
		}
		// With what the capacitors and windings carry at the moment the run is at (D204, D206); a winding on its diodes is no part of
		// the state's solve, and is taken at rest.
		const at = this.windingAt;
		const voltAt = this.voltOf(state, at);
		const volt = (node: string) => voltAt(node) ?? 0;
		const currents = state.dynamics ? this.currentsAt(state, at, 'carried') : state.amps;
		const powers = new Map<string, { given: number; delivered: number; lost: number; stored?: number }>();
		state.placed.forEach(({ element, tag }, index) => {
			const amps = currents[index];
			let each = powers.get(tag.part);
			if (!each) {
				each = { given: 0, delivered: 0, lost: 0 };
				powers.set(tag.part, each);
			}
			switch (element.is) {
				case 'resistor':
					each.lost += amps * amps * element.ohms;
					break;
				case 'light':
					each.lost += (volt(element.a) - volt(element.k)) * amps;
					break;
				case 'regulator':
					// What comes in at its input, less what it gives at its output: its drop and its own current, as heat. A regulator that
					// gives nothing takes a tenth of a nanoampere at 12 V from its input, which no figure of a run holds.
					if (state.modes![index] !== 'off') {
						each.lost += (volt(element.vin) - volt(element.gnd)) * (amps + element.quiescent) - (volt(element.vout) - volt(element.gnd)) * amps;
					}
					break;
				case 'source': {
					// Its own voltage gives its current out of its plus, and its resistance in a row with it turns some into heat; one at
					// its limit gives what its load takes at it, and what its resistance turns into heat (D244).
					const own = state.modes![index] === 'limiting' ? (volt(element.plus) - volt(element.minus)) * amps + amps * amps * element.ohms : element.volts * amps, heat = amps * amps * element.ohms;
					if (tag.role === 'supply') {
						each.given += own;
					} else if (tag.role === 'motor') {
						// A motor's turning stands against what drives it: what its current carries against it goes to its shaft.
						each.delivered -= own;
					} else if (own > 0) {
						// A source that is no supply and gives: power from nothing, which no part but a supply has.
						each.given += own;
					} else {
						// A sensor's output stage, which its own supply feeds (D197): the drop from its VCC to its output, as heat.
						each.lost -= own;
					}
					each.lost += heat;
					break;
				}
			}
		});
		// Each capacitor takes into its charge its voltage times its current, and turns into heat in its series resistance the square
		// of its current times it (D204); each carried winding takes into its field its current times the voltage across its
		// inductance (D206).
		const dynamics = state.dynamics;
		if (dynamics) {
			const carried = this.stateAt(state, at);
			this.units.forEach((unit, place) => {
				for (const member of unit.members) {
					const capacitor = this.capacitors[member.index];
					const own = member.share * carried.drive[place];
					let each = powers.get(capacitor.part);
					if (!each) {
						each = { given: 0, delivered: 0, lost: 0 };
						powers.set(capacitor.part, each);
					}
					each.stored = (each.stored ?? 0) + carried.x[place] * own;
					each.lost += capacitor.ohms * own * own;
				}
			});
			const nu = this.units.length;
			dynamics.windings.forEach((winding, m) => {
				const each = powers.get(winding.part);
				if (each && dynamics.ways.carried[m]) {
					each.stored = (each.stored ?? 0) + carried.drive[nu + m] * carried.x[nu + m];
				}
			});
		}
		return powers;
	}

	/** The supply voltage of the microcontroller in the state the run is in, its `VCC` over its `GND`, at a time as `volts` takes it. */
	chipSupply(at?: number): number | undefined {
		const chip = this.setup.chip;
		if (!chip) {
			return undefined;
		}
		const pin = chip.model.is === 'chip' ? BASEHALF_BOARD_CHIP_SUPPLY[chip.model.chip].vcc : 'VCC';
		const vcc = this.volts(chip.nodes.get(pin) ?? baseHalfBoardLoneNode(chip.name, pin), at);
		const gnd = this.volts(chip.nodes.get('GND') ?? baseHalfBoardLoneNode(chip.name, 'GND'), at);
		return vcc !== undefined && gnd !== undefined ? Math.round((vcc - gnd) * 1e9) / 1e9 : undefined;
	}

	/** The time of the state the run leaves is counted, and its windings followed to its end. */
	private leave(at: number, natural = true, findings: IBaseHalfBoardCurrentsFinding[] = []): void {
		const state = this.current;
		if (!state) {
			return;
		}
		this.advance(at, natural, findings);
		// The capacitors and windings to its end: what the supplies gave for what they took, each capacitor's ripple, and what each
		// holds, from which the next state carries them (D204, D206).
		this.surgeTo(state, at, findings);
		this.junctionsTo(state, at, findings);
		this.filmsTo(state, at, findings);
		if (state.dynamics) {
			this.rippleTo(state, at, findings);
			if (at > this.statesAt) {
				this.avalancheTo(state, at);
				this.chargeTaken(state, this.movedTo(state, at), this.charge);
				this.stateFrom.set(this.stateAt(state, at).x);
				this.statesAt = at;
				this.carriedBy = undefined;
			}
		} else {
			this.rippleTo(state, at, findings);
		}
		const time = Math.max(0, at - this.since);
		if (state.supplies) {
			state.supplies.forEach((amps, index) => this.charge[index] += amps * time);
			for (const [part, amps] of state.drawn ?? []) {
				this.partCharge.set(part, (this.partCharge.get(part) ?? 0) + amps * time);
			}
			this.workedTime += time;
		} else {
			this.unworkedTime += time;
		}
	}

	/**
	 * A servo's motor as its VCC sees it while its loop drives it (D236):
	 * its own bridge puts that share of its VCC across its winding, against
	 * what its turning makes, and draws that share of its winding's current
	 * from its VCC; so its VCC sees what its turning makes over that share,
	 * behind its winding over that share squared. Nothing while its loop
	 * does not drive it, where its bridge holds its motor's two ends
	 * together and its current goes round inside it.
	 */
	private servoElement(servo: IActuated['servos'][number], variables: ReadonlyMap<string, number> | undefined): BaseHalfBoardDcElement | undefined {
		const drive = variables?.get(servo.part.name) ?? 0;
		if (drive === 0) {
			return undefined;
		}
		const turning = variables?.get(`${servo.part.name}${BASEHALF_BOARD_SERVO_TURNING}`) ?? 0;
		const nodeOf = (pin: string) => servo.part.nodes.get(pin) ?? baseHalfBoardLoneNode(servo.part.name, pin);
		return { is: 'source', plus: nodeOf('VCC'), minus: nodeOf('GND'), volts: turning / drive, ohms: servo.ohms / (drive * drive) };
	}

	/** Whether a stepper's driver draws: while it has power and is enabled, its `EN` not high (D238). */
	private stepperDraws(part: IBaseHalfBoardCircuitPart, levels: IBaseHalfBoardCircuitState): boolean {
		return levels.levelFor(part, 'VM') === 'high' && levels.levelFor(part, 'GND') === 'low' && (!part.nodes.has('EN') || levels.levelFor(part, 'EN') !== 'high');
	}

	/**
	 * A stepper's driver as its supply sees it (D238): a resistance across its
	 * `VM` and its `GND` that takes the power its coils take at the voltage of
	 * the supply that holds its `VM`.
	 */
	private stepperElement(stepper: IActuated['steppers'][number], variables: ReadonlyMap<string, number> | undefined): BaseHalfBoardDcElement {
		const watts = Math.max(variables?.get(`${stepper.part.name}${BASEHALF_BOARD_STEPPER_WATTS}`) ?? stepper.watts, 1e-9);
		const nodeOf = (pin: string) => stepper.part.nodes.get(pin) ?? baseHalfBoardLoneNode(stepper.part.name, pin);
		return { is: 'resistor', a: nodeOf('VM'), b: nodeOf('GND'), ohms: stepper.volts * stepper.volts / watts };
	}

	/** The elements of a state: those of every state, the pressed buttons, and what the drivers with power do. */
	private elementsOf(pins: ReadonlyMap<string, BaseHalfBoardPinState> | undefined, others: ReadonlyMap<string, ReadonlyMap<string, BaseHalfBoardPinState>>, pressed: ReadonlySet<string>, levels: IBaseHalfBoardCircuitState, variables: ReadonlyMap<string, number> | undefined, conducting: ReadonlySet<string>): { readonly element: BaseHalfBoardDcElement; readonly tag: ITag }[] {
		const all = [...this.fixed];
		// A battery's pins above 0 V at its share of their full voltage, by the charge it has given (D243).
		for (const cell of this.cells) {
			const share = variables?.get(`${cell.part}${BASEHALF_BOARD_BATTERY_SHARE}`) ?? cell.start;
			all.forEach(({ element, tag }, index) => {
				if (tag.role === 'supply' && tag.part === cell.part && element.is === 'source') {
					all[index] = { element: { ...element, volts: element.volts * share }, tag };
				}
			});
		}
		const nodeOf = (part: IBaseHalfBoardCircuitPart, pin: string) => part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
		for (const button of this.buttons) {
			if (pressed.has(button.name)) {
				all.push({ element: { is: 'resistor', a: nodeOf(button, '1'), b: nodeOf(button, '2'), ohms: BASEHALF_BOARD_BUTTON_OHMS }, tag: { part: button.name, role: 'button' } });
			}
		}
		// The actuators and the parts a world senses (docs/specs/world-running.md, "Actuators on a board").
		const { motors, bridges, draws, mosfets, potentiometers, encoders } = this.actuated;
		for (const { part, ohms } of motors) {
			// Its winding, in series with the voltage its turning makes against what drives it: its current out of pin 1 into the
			// circuit is what this element gives.
			all.push({ element: { is: 'source', plus: nodeOf(part, '1'), minus: nodeOf(part, '2'), volts: variables?.get(part.name) ?? 0, ohms }, tag: { part: part.name, role: 'motor' } });
		}
		for (const { part, ohms, bipolar } of bridges) {
			for (const [pin, state] of others.get(part.name) ?? []) {
				if (state !== 'high' && state !== 'low') {
					continue;
				}
				const [from, to] = state === 'high' ? [nodeOf(part, 'VM'), nodeOf(part, pin)] : [nodeOf(part, pin), nodeOf(part, 'GND')];
				if (!bipolar) {
					// A MOSFET's switch: its resistance, both ways.
					all.push({ element: { is: 'resistor', a: from, b: to, ohms }, tag: { part: part.name, pin, role: 'bridge' } });
					continue;
				}
				// A bipolar switch carries one way, along its curve; the current back goes through its clamp diode across it (D235).
				all.push({ element: { is: 'light', a: from, k: to, curve: state === 'high' ? bipolar.source : bipolar.sink }, tag: { part: part.name, pin, role: 'bridge' } });
				all.push({ element: { is: 'light', a: to, k: from, curve: bipolar.clamp }, tag: { part: part.name, pin, role: 'bridge' } });
			}
		}
		for (const servo of this.actuated.servos) {
			const { part, idleOhms } = servo;
			if (levels.levelFor(part, 'VCC') !== 'high' || levels.levelFor(part, 'GND') !== 'low') {
				continue;
			}
			// Its electronics at rest, and its motor while its loop drives it (D236).
			all.push({ element: { is: 'resistor', a: nodeOf(part, 'VCC'), b: nodeOf(part, 'GND'), ohms: idleOhms }, tag: { part: part.name, role: 'draw' } });
			const motor = this.servoElement(servo, variables);
			if (motor) {
				all.push({ element: motor, tag: { part: part.name, role: 'draw' } });
			}
		}
		for (const stepper of this.actuated.steppers) {
			if (this.stepperDraws(stepper.part, levels)) {
				all.push({ element: this.stepperElement(stepper, variables), tag: { part: stepper.part.name, role: 'draw' } });
			}
		}
		for (const { part, supply, ohms } of draws) {
			const powered = levels.levelFor(part, supply) === 'high' && levels.levelFor(part, 'GND') === 'low';
			// A sensor draws while it has power.
			if (powered && part.model.is === 'sensor') {
				all.push({ element: { is: 'resistor', a: nodeOf(part, supply), b: nodeOf(part, 'GND'), ohms }, tag: { part: part.name, role: 'draw' } });
			}
		}
		for (const { part, ohms } of mosfets) {
			if (conducting.has(part.name)) {
				all.push({ element: { is: 'resistor', a: nodeOf(part, 'D'), b: nodeOf(part, 'S'), ohms }, tag: { part: part.name, role: 'mosfet' } });
			}
		}
		// Each output of a sensor that has power: what its curve gives for what it reads, through its resistance (D195), over its own
		// ground (D211). Its output stage is fed by the sensor's own supply, so what it gives its load comes in at its VCC (D197): a
		// regulator of the solve from its VCC to a node of its own, which holds that node at what the curve gives over its GND, or, for
		// a curve that is a share of its supply, at that share of its VCC over its GND at each moment; then its resistance to the
		// output. Held below its VCC, as before D211, its output moved with any drop on its supply's way.
		for (const { part, model } of this.actuated.sensors) {
			if (levels.levelFor(part, 'VCC') !== 'high' || levels.levelFor(part, 'GND') !== 'low') {
				continue;
			}
			for (const output of model.outputs) {
				const quantity = variables?.get(`${part.name}.${output}`) ?? model.reads;
				const stage = `${baseHalfBoardLoneNode(part.name, output)}~stage`;
				// A share of its supply: the curve over the supply it is given at, times its VCC over its GND; otherwise volts.
				const share = model.supply !== undefined ? baseHalfBoardSensorVolts(model.curve, model.supply, quantity, 1) : 0;
				const volts = model.supply !== undefined ? 0 : baseHalfBoardSensorVolts(model.curve, undefined, quantity, 1);
				all.push({ element: { is: 'regulator', vin: nodeOf(part, 'VCC'), gnd: nodeOf(part, 'GND'), vout: stage, volts, ...share !== 0 ? { ratio: share } : {}, dropoutVolts: 0, dropoutOhms: 0, quiescent: 0 }, tag: { part: part.name, pin: output, role: 'sensor' } });
				all.push({ element: { is: 'resistor', a: stage, b: nodeOf(part, output), ohms: model.ohms }, tag: { part: part.name, pin: output, role: 'sensor' } });
			}
		}
		for (const { part, ohms } of potentiometers) {
			// Two resistors that meet at the wiper.
			const [toWiper, fromWiper] = baseHalfBoardPotentiometerHalves(ohms, variables?.get(part.name) ?? 0.5);
			all.push({ element: { is: 'resistor', a: nodeOf(part, '1'), b: nodeOf(part, '2'), ohms: toWiper }, tag: { part: part.name, role: 'potentiometer' } });
			all.push({ element: { is: 'resistor', a: nodeOf(part, '2'), b: nodeOf(part, '3'), ohms: fromWiper }, tag: { part: part.name, role: 'potentiometer' } });
		}
		for (const part of encoders) {
			for (const contact of ['A', 'B'] as const) {
				if (pressed.has(baseHalfBoardContact(part.name, contact))) {
					all.push({ element: { is: 'resistor', a: nodeOf(part, contact), b: nodeOf(part, 'C'), ohms: BASEHALF_BOARD_BUTTON_OHMS }, tag: { part: part.name, pin: contact, role: 'contact' } });
				}
			}
		}
		for (const { part, ohms } of this.actuated.heaters) {
			all.push({ element: { is: 'resistor', a: nodeOf(part, '1'), b: nodeOf(part, '2'), ohms }, tag: { part: part.name, role: 'heater' } });
		}
		for (const { part, ohms } of this.actuated.thermistors) {
			all.push({ element: { is: 'resistor', a: nodeOf(part, '1'), b: nodeOf(part, '2'), ohms: variables?.get(part.name) ?? ohms }, tag: { part: part.name, role: 'thermistor' } });
		}
		for (const driver of this.drivers) {
			const part = driver.part;
			const vcc = nodeOf(part, driver.vcc), gnd = nodeOf(part, 'GND');
			// A microcontroller has power as the run says; a part on the I2C or the SPI bus, a display, or a flash while its levels give it,
			// from its supply or from its battery (D213), with the pins a part of registers pulls low; the others while they drive.
			const onSupply = levels.levelFor(part, driver.vcc) === 'high' && levels.levelFor(part, 'GND') === 'low';
			const onBattery = !onSupply && driver.battery !== undefined && levels.levelFor(part, driver.battery.pin) === 'high' && levels.levelFor(part, 'GND') === 'low';
			const does = driver.chip ? pins
				: isBusPart(part) ? (onSupply || onBattery ? others.get(part.name) ?? new Map<string, BaseHalfBoardPinState>() : undefined)
					: others.get(part.name);
			if (!does) {
				continue;
			}
			if (onBattery) {
				all.push({ element: { is: 'resistor', a: nodeOf(part, driver.battery!.pin), b: gnd, ohms: driver.battery!.ohms }, tag: { part: part.name, role: 'own' } });
			} else if (driver.ownOhms < Infinity) {
				all.push({ element: { is: 'resistor', a: vcc, b: gnd, ohms: driver.ownOhms }, tag: { part: part.name, role: 'own' } });
			}
			// A chip's core on a pin of its own, as an RP2040's on DVDD, at the system clock its firmware runs it at now (D208).
			const ownAt = driver.chip?.figures.ownAt;
			if (ownAt && part.model.is === 'chip') {
				const hertz = variables?.get(`${part.name}${BASEHALF_BOARD_CHIP_HERTZ}`) ?? part.model.clock;
				all.push({ element: { is: 'resistor', a: nodeOf(part, ownAt.pin), b: gnd, ohms: baseHalfBoardOwnOhms(driver.chip!.figures, hertz) }, tag: { part: part.name, role: 'core' } });
			}
			for (const [pin, state] of does) {
				const node = nodeOf(part, pin);
				if (state === 'high') {
					all.push({ element: { is: 'resistor', a: vcc, b: node, ohms: driver.outputOhms }, tag: { part: part.name, pin, role: 'high' } });
				} else if (state === 'low') {
					all.push({ element: { is: 'resistor', a: node, b: gnd, ohms: driver.outputOhms }, tag: { part: part.name, pin, role: 'low' } });
				} else if (state === 'pullup' && driver.chip) {
					all.push({ element: { is: 'resistor', a: vcc, b: node, ohms: driver.chip.figures.pullUpOhms }, tag: { part: part.name, pin, role: 'pull-up' } });
				} else if (state === 'pulldown' && driver.chip?.figures.pullDownOhms !== undefined) {
					all.push({ element: { is: 'resistor', a: node, b: gnd, ohms: driver.chip.figures.pullDownOhms }, tag: { part: part.name, pin, role: 'pull-down' } });
				}
			}
		}
		return all;
	}

	/**
	 * The elements of a state, with its structure (D192): the state's own
	 * elements as they were first worked out for it, where it was worked out
	 * before, with the voltage of each motor's turning as it is now. A state
	 * that is worked out again for another speed of its motors has the
	 * elements it had in all but that voltage.
	 */
	private placedOf(pins: ReadonlyMap<string, BaseHalfBoardPinState> | undefined, others: ReadonlyMap<string, ReadonlyMap<string, BaseHalfBoardPinState>>, pressed: ReadonlySet<string>, levels: IBaseHalfBoardCircuitState, variables: ReadonlyMap<string, number> | undefined, conducting: ReadonlySet<string>): { readonly placed: readonly IPlaced[]; readonly structure: IStructure } {
		// What decides an element beside the state and what follows time: a stepper's and a servo's draw and a part on the I2C bus,
		// by the levels; and the output of a clock whose edges make no state.
		let decided = '';
		for (const { part, supply } of this.actuated.draws) {
			decided += levels.levelFor(part, supply) === 'high' && levels.levelFor(part, 'GND') === 'low' && part.model.is === 'sensor' ? '1' : '0';
		}
		// Whether a stepper's driver draws (D238).
		for (const { part } of this.actuated.steppers) {
			decided += this.stepperDraws(part, levels) ? '1' : '0';
		}
		// A servo's power, and whether its loop drives its motor (D236).
		for (const { part } of this.actuated.servos) {
			decided += levels.levelFor(part, 'VCC') === 'high' && levels.levelFor(part, 'GND') === 'low' ? (variables?.get(part.name) ? '2' : '1') : '0';
		}
		for (const { part, battery } of this.drivers) {
			if (isBusPart(part)) {
				decided += levels.levelFor(part, 'VCC') === 'high' && levels.levelFor(part, 'GND') === 'low' ? '1' : '0';
				// And its battery's level, which gives it power where its supply does not (D213).
				if (battery) {
					decided += levels.levelFor(part, battery.pin) === 'high' ? 'b' : '-';
				}
			} else if (part.model.is !== 'chip' && !this.others.includes(part)) {
				for (const state of others.get(part.name)?.values() ?? []) {
					decided += state[0];
				}
				decided += ';';
			}
		}
		const key = `${this.key}|${this.slow}|${[...conducting].join(',')}|${decided}`;
		const known = this.structures.get(key);
		if (known) {
			if (known.motors.length === 0) {
				return { placed: known.placed, structure: known };
			}
			const placed = known.placed.slice();
			for (const index of known.motors) {
				const { element, tag } = placed[index];
				// A motor's element is a source, whose voltage is its turning's; a servo's, its motor through its bridge (D236).
				if (element.is === 'source' && tag.role === 'motor') {
					placed[index] = { element: { ...element, volts: variables?.get(tag.part) ?? 0 }, tag };
				} else if (element.is === 'source') {
					const servo = this.actuated.servos.find(each => each.part.name === tag.part);
					const motor = servo && this.servoElement(servo, variables);
					if (motor) {
						placed[index] = { element: motor, tag };
					}
				} else {
					// A stepper's driver takes the power its coils take now (D238).
					const stepper = this.actuated.steppers.find(each => each.part.name === tag.part);
					if (stepper) {
						placed[index] = { element: this.stepperElement(stepper, variables), tag };
					}
				}
			}
			return { placed, structure: known };
		}
		const placed = this.elementsOf(pins, others, pressed, levels, variables, conducting);
		const steppers = new Set(this.actuated.steppers.map(({ part }) => part.name));
		const structure: IStructure = { key, placed, motors: placed.flatMap((each, index) => each.tag.role === 'motor' || (each.tag.role === 'draw' && (each.element.is === 'source' || steppers.has(each.tag.part))) ? [index] : []) };
		if (this.structures.size < MOST_STATES) {
			this.structures.set(key, structure);
		}
		return { placed, structure };
	}

	/** Works out a state that is new: its currents, the most of each part, what is over a rating, and what is said beside a part. */
	private work(at: number, pins: ReadonlyMap<string, BaseHalfBoardPinState> | undefined, others: ReadonlyMap<string, ReadonlyMap<string, BaseHalfBoardPinState>>, pressed: ReadonlySet<string>, levels: IBaseHalfBoardCircuitState, findings: IBaseHalfBoardCurrentsFinding[], variables?: ReadonlyMap<string, number>): IState {
		this.workedStates++;
		const nodeOf = (part: IBaseHalfBoardCircuitPart, pin: string) => part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
		// A MOSFET conducts while its gate is at its volts or more over its source (docs/specs/world-running.md): the levels
		// guess which do, and the circuit is worked out again until the voltages agree with every guess.
		const mosfets = this.actuated.mosfets;
		const byLevels = new Set(mosfets.filter(({ part }) => levels.levelFor(part, 'G') === 'high').map(({ part }) => part.name));
		let conducting: ReadonlySet<string> = byLevels;
		let { placed, structure } = this.placedOf(pins, others, pressed, levels, variables, conducting);
		// The plan of its equations is its structure's, kept for each of its pieces (D192).
		let result = solveBaseHalfBoardDc(placed.map(each => each.element), { guess: this.guess, plans: this.plans, shape: structure.key });
		for (let round = 0; round <= mosfets.length && result.solution; round++) {
			const solved = result.solution;
			const next = new Set(mosfets.filter(({ part, volts }) => {
				// Its gate over its source, where the two are in one island (D234).
				const over = baseHalfBoardDcOver(solved.volts, nodeOf(part, 'G'), nodeOf(part, 'S'));
				return over !== undefined && over >= volts - 1e-9;
			}).map(({ part }) => part.name));
			if (next.size === conducting.size && [...next].every(name => conducting.has(name))) {
				break;
			}
			conducting = next;
			({ placed, structure } = this.placedOf(pins, others, pressed, levels, variables, conducting));
			result = solveBaseHalfBoardDc(placed.map(each => each.element), { guess: this.guess, plans: this.plans, shape: structure.key });
		}
		const who = (index: number) => placed[index].tag.pin !== undefined ? `${placed[index].tag.part}.${placed[index].tag.pin}` : placed[index].tag.part;
		if (!result.solution) {
			const problem = result.problem;
			if (problem.is === 'conflict') {
				const net = problem.node.startsWith('~') ? 'one pin' : `the net "${problem.node}"`;
				this.find(findings, 'conflict', problem.node, [who(problem.first), who(problem.second)],
					`${who(problem.first)} holds ${net} at ${voltsText(problem.volts[0])}, and ${who(problem.second)} at ${voltsText(problem.volts[1])}: two sources hold one net at two voltages with nothing between them, so the currents of that state are not worked out.`);
			} else {
				const parts = [...new Set(problem.elements.map(index => placed[index].tag.part))];
				this.find(findings, 'unsettled', parts[0] ?? this.supplies[0]?.name ?? '', [], parts.length > 0
					? `The currents of the circuit do not come to rest: what ${listed(parts.map(part => `"${part}"`))} ${parts.length === 1 ? 'does' : 'do'} kept changing, so the currents of that state are not worked out.`
					: 'The equations of the circuit have no single answer in that state, so its currents are not worked out.');
			}
			return { supplies: undefined, volts: Object.assign(new Map(), { same: () => false }), lit: new Set() };
		}
		const solution = result.solution;
		this.guess = solution.modes.slice(0, this.fixed.length) as BaseHalfBoardDcMode[];
		// In a state where two drivers fight over a level, the fault is their conflict, and nothing is held to a rating.
		const fought = levels.findings.some(finding => finding.kind === 'conflict');
		const volt = (node: string) => solution.volts.get(node);

		// The lights this state lights by their current, and those its levels light that carry too little to be seen.
		const lit = new Set<string>();
		const dim: number[] = [];
		// What the run asks of each motor: the voltage across it and its current; and the power of each heater.
		const motors = new Map<string, { volts: number; amps: number }>();
		const heaters = new Map<string, number>();
		const enableOff = new Map<string, IEnableOff>();
		// A MOSFET whose levels would have it conduct and whose gate is below what it conducts from is said beside it.
		for (const { part, volts } of mosfets) {
			if (byLevels.has(part.name) && !conducting.has(part.name)) {
				const over = baseHalfBoardDcOver(solution.volts, nodeOf(part, 'G'), nodeOf(part, 'S'));
				this.say(part.name, 'gate', `From ${seconds(at)} s its gate is ${over !== undefined ? `at ${voltsText(over)} over its source` : 'held by nothing over its source'}, below the ${voltsText(volts)} from which it conducts, so it is off where its levels would have it on: a MOSFET of a lower gate threshold ("volts"), or a driver for its gate, turns it on.`, !fought);
			}
		}
		// What each supply gave, by which the time of the state is counted.
		const supplied = this.supplies.map(() => 0);
		placed.forEach(({ element, tag }, index) => {
			const amps = solution.amps[index];
			switch (tag.role) {
				case 'supply':
					if (element.is === 'source' && element.volts > 0) {
						supplied[this.supplies.findIndex(part => part.name === tag.part)] += amps;
					}
					break;
				case 'regulator': {
					if (element.is === 'regulator') {
						const vin = volt(element.vin) ?? 0, vout = volt(element.vout) ?? 0, gnd = volt(element.gnd) ?? 0;
						const giving = solution.modes[index] !== 'off';
						const figures = this.electrical.parts.get(tag.part);
						if (solution.modes[index] === 'dropout' && figures?.is === 'regulator') {
							this.say(tag.part, 'dropout', `In dropout from ${seconds(at)} s: its input of ${voltsText(vin - gnd)} is less than its ${voltsText(element.volts)} and the ${dropText(vin - vout)} it drops at ${ampsText(amps)} (${figures.dropoutLeast > 0 ? `${dropText(figures.dropoutLeast)} at no current and ` : ''}${dropText(figures.dropout)} at ${ampsText(figures.amps)}), and it gives ${voltsText(vout - gnd)}.`, !fought);
						}
						// Held off by its enable, where its input would let it give: said with the spans it was so (D187).
						const enable = element.enable;
						const enabled = enable ? volt(enable.node) : undefined;
						if (!giving && enable && figures?.is === 'regulator' && figures.enable && vin - gnd > 0 && (enabled === undefined || enabled - gnd < enable.volts) && !fought) {
							enableOff.set(tag.part, { pin: `${tag.part}.${figures.enable.pin}`, volts: enabled === undefined ? undefined : enabled - gnd, from: enable.volts });
						}
					}
					break;
				}
				case 'light': {
					// A light is lit by its current; one its levels light that carries too little is dim.
					if (amps >= BASEHALF_BOARD_LIGHT_LIT * (1 - 1e-9)) {
						lit.add(tag.part);
					} else if (levels.lit.has(tag.part) && !fought) {
						dim.push(index);
					}
					break;
				}
				case 'motor': {
					// The element gives its current out of pin 1: the motor carries it from pin 1 to pin 2 the other way.
					const one = element.is === 'source' ? volt(element.plus) : undefined, two = element.is === 'source' ? volt(element.minus) : undefined;
					if (one !== undefined && two !== undefined) {
						motors.set(tag.part, { volts: one - two, amps: -amps });
					}
					break;
				}
				case 'heater':
					// What it turns into heat heats its body.
					heaters.set(tag.part, element.is === 'resistor' ? amps * amps * element.ohms : 0);
					break;
			}
		});

		// What each stepper and servo draws in it, for the mean current of a stretch: a servo's electronics and its motor (D236).
		const drawn = new Map<string, number>();
		placed.forEach(({ tag }, index) => {
			if (tag.role === 'draw') {
				drawn.set(tag.part, (drawn.get(tag.part) ?? 0) + Math.abs(solution.amps[index]));
			}
		});
		// What each MOSFET does in it: whether it conducts, its current, and the voltage across it (D191).
		const mosfetMoments: IBaseHalfBoardMosfetMoment[] = this.mosfetHeat ? mosfets.map(({ part }) => {
			const index = placed.findIndex(each => each.tag.role === 'mosfet' && each.tag.part === part.name);
			const drain = volt(nodeOf(part, 'D')), source = volt(nodeOf(part, 'S'));
			return { part: part.name, on: index >= 0, amps: index >= 0 ? Math.abs(solution.amps[index]) : 0, volts: drain !== undefined && source !== undefined ? drain - source : undefined };
		}) : [];
		// The ways of its capacitors and windings, and the state at rest (D187, D204, D206): what each part carries follows them, and
		// is held to its ratings at the moments of the run; a board without them is held at rest, here.
		const dynamics = this.dynamicsOf(placed, solution, structure);
		// The voltage of every node a source reaches: what the run says of a net that both levels reach is by it (D187).
		const kept: IState = {
			supplies: supplied, volts: solution.volts, lit, ...motors.size > 0 ? { motors } : {}, ...heaters.size > 0 ? { heaters } : {},
			placed, structure, solution, amps: solution.amps, modes: solution.modes, ...solution.usable ? { usable: solution.usable } : {}, fought, conducting, ...drawn.size > 0 ? { drawn } : {},
			...enableOff.size > 0 ? { enableOff } : {}, ...mosfetMoments.length > 0 ? { mosfets: mosfetMoments } : {}, ...dynamics ? { dynamics } : {}
		};
		if (!dynamics) {
			this.record(kept, solution.amps, at, findings, false);
		}
		for (const index of dim) {
			const part = placed[index].tag.part;
			if (!this.said.has(`dim|${part}`)) {
				this.find(findings, 'dim', part, [], this.dimMessage(placed, index, solution));
			}
		}
		return kept;
	}

	/**
	 * What a record of a state takes of its elements, laid out once for its
	 * structure (D192): the part of each element and its place among those
	 * that carry, the pins that carry, the supplies' and the drivers' places,
	 * and the figures each element's part is held to.
	 */
	private recordPlanOf(structure: IStructure): IRecordPlan {
		if (structure.record) {
			return structure.record;
		}
		const placed = structure.placed;
		const nodeOf = (part: IBaseHalfBoardCircuitPart, pin: string) => part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
		const parts: string[] = [];
		const slots = new Map<string, number>();
		const slotOf = (part: string) => {
			let slot = slots.get(part);
			if (slot === undefined) {
				slot = parts.length;
				parts.push(part);
				slots.set(part, slot);
			}
			return slot;
		};
		const pins: { part: string; pin: string; where: string; note: string }[] = [];
		const pinsOfPart = new Map<string, number[]>();
		const pinOf = (part: string, pin: string) => {
			const index = pins.length;
			pins.push({ part, pin, where: `${part}.${pin}`, note: `note|${part}.${pin}` });
			pinsOfPart.set(part, [...pinsOfPart.get(part) ?? [], index]);
			return index;
		};
		const count = placed.length;
		const partOf = new Int32Array(count).fill(-1), pinOfElement = new Int32Array(count).fill(-1), supplyOf = new Int32Array(count).fill(-1), driverOf = new Int32Array(count).fill(-1);
		const fromVm = new Uint8Array(count);
		const drives = new Uint8Array(this.drivers.length);
		const diodes: number[] = [];
		placed.forEach(({ element, tag }, index) => {
			switch (tag.role) {
				case 'supply':
					supplyOf[index] = this.supplies.findIndex(part => part.name === tag.part);
					break;
				case 'bridge': {
					partOf[index] = slotOf(tag.part);
					pinOfElement[index] = pinOf(tag.part, tag.pin!);
					const bridge = this.actuated.bridges.find(each => each.part.name === tag.part)!;
					fromVm[index] = (element.is === 'resistor' || element.is === 'light') && element.a === nodeOf(bridge.part, 'VM') ? 1 : 0;
					break;
				}
				case 'own':
				case 'core':
				case 'high':
				case 'low':
				case 'pull-up':
				case 'pull-down': {
					const driver = this.drivers.findIndex(each => each.part.name === tag.part);
					driverOf[index] = driver;
					drives[driver] = 1;
					if (tag.pin !== undefined) {
						pinOfElement[index] = pinOf(tag.part, tag.pin);
					}
					break;
				}
				default:
					partOf[index] = slotOf(tag.part);
					if (tag.role === 'diode') {
						diodes.push(index);
					}
			}
		});
		const driverSlots = Int32Array.from(this.drivers.map(driver => slotOf(driver.part.name)));
		const supplySlots = Int32Array.from(this.supplies.map(part => slotOf(part.name)));
		placed.forEach(({ tag }, index) => {
			if (partOf[index] < 0) {
				partOf[index] = slots.get(tag.part)!;
			}
		});
		// The elements of each group of a chip's pins whose currents its data sheet sums, each with whether it sinks.
		const groups = this.drivers.map(driver => (driver.chip?.figures.groups ?? []).map(group => {
			const of = new Set(baseHalfBoardGroupPins(group.of));
			return placed.flatMap(({ tag }, index) => tag.part === driver.part.name && tag.pin !== undefined && of.has(tag.pin) && (tag.role === 'low' || tag.role === 'high' || tag.role === 'pull-up' || tag.role === 'pull-down') ? [{ index, sinks: tag.role === 'low' || tag.role === 'pull-down' }] : []);
		}));
		const mosfetElements = this.actuated.mosfets.map(({ part }) => ({
			part: part.name,
			channel: placed.findIndex(({ tag }) => tag.role === 'mosfet' && tag.part === part.name),
			body: placed.findIndex(({ tag }) => tag.role === 'body' && tag.part === part.name)
		}));
		const mosfetSlots = [...new Set(mosfetElements.map(each => slots.get(each.part)).filter((slot): slot is number => slot !== undefined))];
		const plan: IRecordPlan = {
			parts, partOf, pinOf: pinOfElement, supplyOf, driverOf, fromVm, pins, drives, driverSlots, supplySlots, diodes, groups, mosfetSlots, mosfetElements,
			pinsOf: this.drivers.map(driver => pinsOfPart.get(driver.part.name) ?? []),
			bridgePins: this.actuated.bridges.map(bridge => pinsOfPart.get(bridge.part.name) ?? []),
			figures: placed.map(({ tag }) => this.electrical.parts.get(tag.part)),
			overs: placed.map(({ tag }) => `over|${tag.part}`),
			amps: new Float64Array(parts.length), watts: parts.map(() => undefined), set: new Uint8Array(parts.length),
			pinAmps: new Float64Array(pins.length), vcc: new Float64Array(this.drivers.length), gnd: new Float64Array(this.drivers.length), supplied: new Float64Array(this.supplies.length),
			mosts: parts.map(() => undefined), pinMosts: pins.map(() => undefined)
		};
		structure.record = plan;
		return plan;
	}

	/**
	 * What each part carried in a state with its elements' currents, with its
	 * power where it heats: by its current at rest, or with the windings
	 * where they are (D187). And what each supply gave. It is written into the
	 * plan's places, for the record that reads it next. With `signed`, as the
	 * meter adds it up (D248), a part of one way carries its current with its
	 * sign; a part of several, as a servo's draws, the sizes of its ways.
	 */
	private carry(plan: IRecordPlan, placed: readonly IPlaced[], currents: readonly number[], volt: (node: string) => number | undefined, modes: readonly BaseHalfBoardDcMode[], signed = false): void {
		const { amps: carried, watts, set, pinAmps, vcc, gnd, supplied } = plan;
		// A part of one way carries its current with its sign, its element's from its first end to its second, where it is signed
		// (D248); otherwise its size.
		const sized = (amps: number) => signed ? amps : Math.abs(amps);
		const bridgePins = new Set<number>();
		set.fill(0);
		vcc.fill(0);
		gnd.fill(0);
		supplied.fill(0);
		const put = (slot: number, amps: number, power: number | undefined) => {
			carried[slot] = amps;
			watts[slot] = power;
			set[slot] = 1;
		};
		for (let index = 0; index < placed.length; index++) {
			const { element, tag } = placed[index];
			const amps = currents[index];
			const slot = plan.partOf[index];
			switch (tag.role) {
				case 'supply':
					if (element.is === 'source' && element.volts > 0) {
						supplied[plan.supplyOf[index]] += amps;
					}
					break;
				case 'regulator':
					if (element.is === 'regulator') {
						const vin = volt(element.vin) ?? 0, vout = volt(element.vout) ?? 0, ground = volt(element.gnd) ?? 0;
						const giving = modes[index] !== 'off';
						put(slot, amps, giving ? (vin - vout) * amps + (vin - ground) * element.quiescent : 0);
					}
					break;
				case 'resistor':
					put(slot, sized(amps), element.is === 'resistor' ? amps * amps * element.ohms : undefined);
					break;
				case 'light':
				case 'diode':
					if (element.is === 'light') {
						const across = (volt(element.a) ?? 0) - (volt(element.k) ?? 0);
						put(slot, amps, amps > 0 ? across * amps : 0);
					}
					break;
				case 'button':
				case 'motor':
					// A motor's element gives its current out of pin 1: the motor carries it from pin 1 to pin 2 the other way.
					put(slot, signed ? -amps : Math.abs(amps), undefined);
					break;
				case 'draw':
					// A servo draws for its electronics and for its motor, both from its VCC (D236).
					put(slot, (set[slot] ? carried[slot] : 0) + Math.abs(amps), undefined);
					break;
				case 'mosfet':
				case 'body':
					// A MOSFET carries its drain's current: its channel's from its drain to its source, less its body diode's from its source
					// to its drain (D211), as a signed sum here, whose size is taken below.
					put(slot, (set[slot] ? carried[slot] : 0) + (tag.role === 'mosfet' ? amps : -amps), undefined);
					break;
				case 'inductor':
					// An inductor carries its winding's current, and turns into heat its square times its resistance (D206).
					put(slot, sized(amps), element.is === 'source' ? amps * amps * element.ohms : undefined);
					break;
				case 'sensor':
					// What its outputs give, beside what it draws (D195): each output's stage gives what its resistance carries (D211).
					if (element.is === 'regulator') {
						put(slot, (set[slot] ? carried[slot] : 0) + Math.abs(amps), undefined);
					}
					break;
				case 'bridge': {
					// The current of each output, and what the bridge takes from its VM: what its switches from VM give. A bipolar
					// output's switch and its clamp diode carry one way each, never both (D235).
					pinAmps[plan.pinOf[index]] = (bridgePins.has(plan.pinOf[index]) ? pinAmps[plan.pinOf[index]] : 0) + Math.abs(amps);
					bridgePins.add(plan.pinOf[index]);
					const fromVm = plan.fromVm[index] ? amps : 0;
					put(slot, (set[slot] ? carried[slot] : 0) + sized(fromVm), undefined);
					break;
				}
				case 'heater':
				case 'thermistor':
					// What it turns into heat, as a resistor does: a heater's heats its body.
					put(slot, sized(amps), element.is === 'resistor' ? amps * amps * element.ohms : 0);
					break;
				case 'capacitor':
					// A capacitor's leakage is recorded with what it carries (D204).
					break;
				case 'potentiometer':
				case 'contact':
					// Two halves, or two contacts: the more of the two.
					put(slot, Math.max(set[slot] ? carried[slot] : 0, Math.abs(amps)), undefined);
					break;
				default: {
					// A driver's own current, and its pins': what comes in at its VCC and goes out at its GND. A chip's core's comes in
					// at its own pin, an RP2040's DVDD, and goes out at its GND (D208).
					const driver = plan.driverOf[index];
					if (tag.role === 'own') {
						vcc[driver] += amps;
						gnd[driver] += amps;
					} else if (tag.role === 'low' || tag.role === 'pull-down' || tag.role === 'core') {
						gnd[driver] += amps;
					} else {
						vcc[driver] += amps;
					}
					if (tag.pin !== undefined) {
						pinAmps[plan.pinOf[index]] = Math.abs(amps);
					}
				}
			}
		}
		for (const slot of plan.mosfetSlots) {
			carried[slot] = sized(carried[slot]);
		}
		for (let driver = 0; driver < plan.driverSlots.length; driver++) {
			put(plan.driverSlots[driver], plan.drives[driver] ? sized(vcc[driver]) : 0, undefined);
		}
		for (let supply = 0; supply < plan.supplySlots.length; supply++) {
			put(plan.supplySlots[supply], supplied[supply], undefined);
		}
	}

	/**
	 * Takes the most of each part and pin of a state, with these currents of
	 * its elements, at a time, and holds each part to its ratings. With
	 * `wound`, the currents are those of the windings where they are, which
	 * change within a state: a part's most is then taken where it is more to
	 * the three figures a report gives, so that its time is the first at
	 * which it came to what the report says (D187).
	 */
	private record(state: IState, currents: readonly number[], at: number, findings: IBaseHalfBoardCurrentsFinding[], wound: boolean): void {
		const placed = state.placed!;
		const plan = this.recordPlanOf(state.structure!);
		this.recordNets(state, at, wound);

		// The most of each part, with what the capacitors carry at this moment (D204).
		this.carry(plan, placed, currents, this.voltOf(state, at), state.modes!);
		// Rounding keeps the order of two currents, so only a current above the most so far is rounded.
		const greater = (amps: number, than: number) => wound ? amps > than && figure(amps) > figure(than) : more(amps, than);
		// Each most is kept where the run keeps it, and the plan holds it by its place (D192).
		for (let slot = 0; slot < plan.parts.length; slot++) {
			if (!plan.set[slot]) {
				continue;
			}
			const amps = plan.amps[slot];
			const before = plan.mosts[slot] ??= this.most.get(plan.parts[slot]);
			if (!before) {
				const most = { amps, watts: plan.watts[slot], at: amps > 0 ? at : undefined };
				this.most.set(plan.parts[slot], most);
				plan.mosts[slot] = most;
			} else if (greater(amps, before.amps)) {
				before.amps = amps;
				before.watts = plan.watts[slot];
				before.at = amps > 0 ? at : undefined;
			}
		}
		for (let index = 0; index < plan.pins.length; index++) {
			const amps = plan.pinAmps[index];
			let before = plan.pinMosts[index];
			if (!before) {
				const { part, pin } = plan.pins[index];
				let kept = this.pinsMost.get(part);
				if (!kept) {
					kept = new Map<string, IMost>();
					this.pinsMost.set(part, kept);
				}
				before = kept.get(pin);
				if (!before) {
					const most = { amps, watts: undefined, at: amps > 0 ? at : undefined };
					kept.set(pin, most);
					plan.pinMosts[index] = most;
					continue;
				}
				plan.pinMosts[index] = before;
			}
			if (greater(amps, before.amps)) {
				before.amps = amps;
				before.watts = undefined;
				before.at = amps > 0 ? at : undefined;
			}
		}
		// A rating is held to what lasts: what a part carries at rest and with its windings, at the voltages at rest. A capacitor's
		// charge passes in some of its time constants, and is held to no rating of heat or of current: the copper, a pin, a
		// resistor's or a regulator's heat; a capacitor is held to the voltage it is rated for (D204).
		// A rating of what lasts is held to the state's own rest: on pieces it only passes through, its rest is not what lasts (D211).
		const own = this.ownState(state);
		const volt = (node: string) => own.volts.get(node);
		let rated = currents;
		if (own !== state) {
			rated = own.amps!;
			this.carry(plan, placed, rated, volt, own.modes!);
		} else if (state.dynamics && (this.units.length > 0 || state.dynamics.freewheels.some(freewheel => freewheel !== undefined))) {
			// What a winding carries on its way is a pulse of the parts it passes, held to their figures of a pulse and a diode's by
			// its mean, not to what lasts (D211).
			rated = this.currentsAt(state, at, 'lasting');
			this.carry(plan, placed, rated, volt, state.modes!);
		}
		if (!state.fought) {
			this.rate(at, placed, rated, volt, plan, findings, state);
			this.holdCopper(plan, placed, rated, state.modes!, findings);
			// The peaks, with what the capacitors and windings carry at this moment, held to what each part takes in a pulse (D206).
			this.ratePulses(state, plan, placed, currents, at, findings);
		}
		if (state.dynamics && this.units.length > 0) {
			this.recordCapacitors(state, currents, at, findings);
		}
		if (state.dynamics) {
			this.recordFreewheels(state, at, findings);
			// A supply's most where its lead turned it, with its width (D211).
			if (wound) {
				this.leadPulse(state, at);
			}
		}
	}

	/**
	 * The pins a winding's current passes on its way at a moment (D211): a
	 * bridge's outputs and a chip's pin through its clamp, each its most; and
	 * a pin's clamp held to the pin's absolute maximum, of its current and of
	 * its voltage beyond its supply, which the clamp's drop puts it at.
	 */
	private recordFreewheels(state: IState, at: number, findings: IBaseHalfBoardCurrentsFinding[]): void {
		const dynamics = state.dynamics!;
		const nu = this.units.length;
		dynamics.freewheels.forEach((freewheel, m) => {
			if (!freewheel) {
				return;
			}
			const amps = Math.abs(this.stateAt(state, at).x[nu + m]);
			if (amps === 0) {
				return;
			}
			for (const carrier of this.freewheelWayNow(freewheel, m)?.carriers ?? []) {
				if (carrier.pin === undefined) {
					continue;
				}
				let kept = this.pinsMost.get(carrier.part);
				if (!kept) {
					kept = new Map<string, IMost>();
					this.pinsMost.set(carrier.part, kept);
				}
				const before = kept.get(carrier.pin);
				if (!before) {
					kept.set(carrier.pin, { amps, watts: undefined, at });
				} else if (amps > before.amps && figure(amps) > figure(before.amps)) {
					before.amps = amps;
					before.at = at;
				}
				if (carrier.kind !== 'clamp' || state.fought) {
					continue;
				}
				const place = this.drivers.findIndex(each => each.part.name === carrier.part);
				const chip = this.drivers[place]?.chip;
				const where = `${carrier.part}.${carrier.pin}`;
				if (!chip || this.said.has(`over|${where}`)) {
					continue;
				}
				// The clamp holds the pin a diode's drop beyond its supply, or below its ground.
				this.clampCurve ??= baseHalfBoardDiodeCurve(BASEHALF_BOARD_DIODE.volts, BASEHALF_BOARD_DIODE.amps);
				const drop = baseHalfBoardFreewheelVolts({ volts: 0, curves: [this.clampCurve] }, amps);
				const overs: string[] = [];
				if (amps > chip.figures.pinAmpsMost * OVER) {
					overs.push(`above its absolute maximum of ${ampsText(chip.figures.pinAmpsMost)}`);
				}
				if (drop > chip.figures.pinVoltsBeyond + 1e-9) {
					overs.push(`and its clamp holds it ${voltsText(drop)} beyond its supply or its ground, past the ${voltsText(chip.figures.pinVoltsBeyond)} it takes`);
				}
				if (overs.length > 0) {
					const winding = dynamics.windings[m].part;
					this.find(findings, 'over rating', where, [where], `${where} carries ${ampsText(amps)} at ${seconds(at)} s as ${winding}'s current goes on through its clamp, ${overs.join(', ')}. A diode across ${winding}, its cathode on the side of its supply, carries the current on instead.`);
				}
			}
		});
	}

	/**
	 * Holds the copper of each net at each pin to the current the pin puts
	 * into it or takes from it at this moment (D191): what each part's
	 * elements give each of its nets, as the solve has them. The places of
	 * the pins are laid out once for the state's structure, as the rest of
	 * its record is (D192): a moment adds each element's current into them,
	 * in the order of the elements, and tells the hold each net in the order
	 * it first reached it, where a pin of the net carries more than it did;
	 * the hold takes nothing of any other.
	 */
	private holdCopper(record: IRecordPlan, placed: readonly IPlaced[], currents: readonly number[], modes: readonly BaseHalfBoardDcMode[], findings: IBaseHalfBoardCurrentsFinding[]): void {
		const hold = this.copperHold;
		if (!hold) {
			return;
		}
		const plan = record.copper ??= this.copperPlanOf(placed);
		const { ways, ends, pins } = plan;
		let count = 0;
		for (let index = 0; index < ways.length; index++) {
			const way = ways[index];
			if (way === CopperWay.None) {
				continue;
			}
			const amps = currents[index], end = 3 * index;
			if (way === CopperWay.Through) {
				count = copperPut(plan, ends[end], -amps, count);
				count = copperPut(plan, ends[end + 1], amps, count);
			} else if (way === CopperWay.Source) {
				count = copperPut(plan, ends[end], amps, count);
				count = copperPut(plan, ends[end + 1], -amps, count);
			} else {
				// What it gives comes in at its input; while it gives, its own current flows from its input to its ground.
				const element = placed[index].element;
				const own = element.is === 'regulator' && modes[index] !== 'off' ? element.quiescent : 0;
				count = copperPut(plan, ends[end], amps, count);
				count = copperPut(plan, ends[end + 1], -(amps + own), count);
				count = copperPut(plan, ends[end + 2], own, count);
			}
		}
		// Each net with the currents of its pins at this moment, held at once: a net is found at its narrowest pin.
		let nets = 0;
		for (let index = 0; index < count; index++) {
			const slot = plan.order[index];
			plan.reached[slot] = 0;
			const pin = pins[slot];
			pin.told.amps = Math.abs(plan.sums[slot]);
			if (!plan.netReached[pin.net]) {
				plan.netReached[pin.net] = 1;
				plan.netOrder[nets++] = pin.net;
				plan.byNet[pin.net].length = 0;
			}
			plan.byNet[pin.net].push(slot);
		}
		for (let index = 0; index < nets; index++) {
			const net = plan.netOrder[index];
			plan.netReached[net] = 0;
			if (plan.found[net]) {
				continue;
			}
			// A net found in another structure is found here too: nothing more of it is held.
			const name = plan.nets[net];
			if (this.copperFound.has(name)) {
				plan.found[net] = 1;
				continue;
			}
			const slots = plan.byNet[net];
			let more = false;
			for (let each = 0; each < slots.length && !more; each++) {
				more = baseHalfBoardCopperCarriesMore(pins[slots[each]].told.amps, pins[slots[each]].most.most);
			}
			if (!more) {
				continue;
			}
			const found = hold.carry(name, slots.map(slot => pins[slot].told));
			// The most of each pin, as the hold keeps it.
			for (const slot of slots) {
				const pin = pins[slot];
				if (baseHalfBoardCopperCarriesMore(pin.told.amps, pin.most.most)) {
					pin.most.most = pin.told.amps;
				}
			}
			if (found) {
				this.copperFound.add(name);
				plan.found[net] = 1;
				this.find(findings, 'over rating', found.pin, [found.pin], found.message);
			}
		}
	}

	/**
	 * Lays out where the currents of a structure's elements go into the nets,
	 * for the hold of the copper (D191): each end of an element on a net, by
	 * its part and its net, and the pin a finding names there, the first its
	 * part names on that net. The node every voltage of the solve is from and
	 * a pin of its own are on no net of the board, and are not held.
	 */
	private copperPlanOf(placed: readonly IPlaced[]): ICopperPlan {
		const ways = new Uint8Array(placed.length);
		const ends = new Int32Array(3 * placed.length).fill(-1);
		const pins: ICopperPlan['pins'][number][] = [];
		const slots = new Map<string, number>();
		const nets: string[] = [];
		const netSlots = new Map<string, number>();
		const slotOf = (part: string, node: string): number => {
			if (node === BASEHALF_BOARD_GROUND || node.startsWith('~')) {
				return -1;
			}
			const key = `${part}\u0000${node}`;
			let slot = slots.get(key);
			if (slot === undefined) {
				let net = netSlots.get(node);
				if (net === undefined) {
					net = nets.length;
					nets.push(node);
					netSlots.set(node, net);
				}
				// The hold keeps a pin's most by its net and its part, through the run.
				const held = `${node}|${part}`;
				let most = this.copperMost.get(held);
				if (!most) {
					most = { most: 0 };
					this.copperMost.set(held, most);
				}
				slot = pins.length;
				pins.push({ told: { part, pin: this.pinOn.get(key) ?? `${part}.${node}`, amps: 0 }, most, net });
				slots.set(key, slot);
			}
			return slot;
		};
		placed.forEach(({ element, tag }, index) => {
			const end = 3 * index;
			switch (element.is) {
				case 'resistor':
					ways[index] = CopperWay.Through;
					ends[end] = slotOf(tag.part, element.a);
					ends[end + 1] = slotOf(tag.part, element.b);
					break;
				case 'light':
					ways[index] = CopperWay.Through;
					ends[end] = slotOf(tag.part, element.a);
					ends[end + 1] = slotOf(tag.part, element.k);
					break;
				case 'source':
					ways[index] = CopperWay.Source;
					ends[end] = slotOf(tag.part, element.plus);
					ends[end + 1] = slotOf(tag.part, element.minus);
					break;
				case 'regulator':
					ways[index] = CopperWay.Regulator;
					ends[end] = slotOf(tag.part, element.vout);
					ends[end + 1] = slotOf(tag.part, element.vin);
					ends[end + 2] = slotOf(tag.part, element.gnd);
					break;
			}
		});
		return {
			ways, ends, pins, nets, found: new Uint8Array(nets.length),
			sums: new Float64Array(pins.length), reached: new Uint8Array(pins.length), order: new Int32Array(pins.length),
			netReached: new Uint8Array(nets.length), netOrder: new Int32Array(nets.length), byNet: nets.map(() => [])
		};
	}

	/** Holds each part of a state to its ratings, by what the plan's places carry. */
	private rate(at: number, placed: readonly IPlaced[], currents: readonly number[], volt: (node: string) => number | undefined, plan: IRecordPlan, findings: IBaseHalfBoardCurrentsFinding[], state?: IState): void {
		for (let index = 0; index < placed.length; index++) {
			const { element, tag } = placed[index];
			const slot = plan.partOf[index];
			if (slot < 0 || !plan.set[slot]) {
				continue;
			}
			const figures = plan.figures[index];
			const now = { amps: plan.amps[slot], watts: plan.watts[slot] };
			const over = plan.overs[index];
			if (tag.role === 'light' && element.is === 'light' && figures?.is === 'led' && figures.amps !== undefined && now.amps > figures.amps * OVER && !this.said.has(over)) {
				this.find(findings, 'over rating', tag.part, [], `${tag.part} carries ${ampsText(now.amps)}, above its most current of ${ampsText(figures.amps)}. ${this.lightFix(placed, index, element, figures.amps)}`);
			} else if (tag.role === 'resistor' && figures?.is === 'resistor' && figures.watts !== undefined && !this.films.figuresOf(tag.part) && (now.watts ?? 0) > figures.watts * OVER && !this.said.has(over)) {
				this.find(findings, 'over rating', tag.part, [], `${tag.part} turns ${wattsText(now.watts!)} into heat, above the ${wattsText(figures.watts)} ${figures.size === undefined ? 'of its "watts"' : `of a resistor in ${figures.size === 'axial' ? 'a through-hole footprint' : `a ${figures.size}`}`}. ${resistorFix(now.watts!)}`);
			} else if (tag.role === 'regulator' && element.is === 'regulator' && figures?.is === 'regulator' && !this.said.has(over)) {
				const overs: string[] = [];
				const fixes: string[] = [];
				if (figures.rated !== undefined && now.amps > figures.rated * OVER) {
					this.regulatorsOver.add(tag.part);
					overs.push(`gives ${ampsText(now.amps)}, above its most current of ${ampsText(figures.rated)}`);
					fixes.push(`A regulator made for ${ampsText(now.amps)} or more, or less on its output, keeps it in its rating.`);
				}
				// The heat it takes in the air of this run: what lets its inside rise from the air to its most. A junction that follows its
				// heat over time is held as it goes (D241).
				const rated = figures.network === undefined ? baseHalfBoardRegulatorWatts(figures, this.ambient) : undefined;
				if (rated !== undefined && (now.watts ?? 0) > rated * OVER) {
					const drop = (volt(element.vin) ?? 0) - (volt(element.vout) ?? 0);
					const air = `with ${celsius(this.ambient)} around it and ${celsius(figures.junction)} at most inside`;
					const takes = (thermal: number) => Math.max(0, figures.junction - this.ambient) / thermal;
					const larger = BASEHALF_BOARD_PACKAGE_THERMAL.map(([name, thermal]) => [name, takes(thermal)] as const).filter(([, watts]) => watts >= now.watts!).sort((a, b) => a[1] - b[1])[0];
					overs.push(`turns ${wattsText(now.watts!)} into heat, its ${voltsText(drop)} from its input to its output at ${ampsText(now.amps)}, above the ${wattsText(rated)} ${figures.package === undefined ? 'its "watts" give' : `a ${figures.package} takes`} ${air}`);
					fixes.push(`A lower input, less current, ${larger ? `a package that takes the heat (a ${larger[0]} takes ${wattsText(larger[1])}), ` : ''}or a regulator that switches keeps it cool.`);
				}
				if (overs.length > 0) {
					this.find(findings, 'over rating', tag.part, [], `${tag.part} ${overs.join(', and ')}. ${fixes.join(' ')}`);
				}
			} else if (tag.role === 'inductor' && figures?.is === 'inductor' && figures.amps !== undefined && now.amps > figures.amps * OVER && !this.said.has(over)) {
				this.find(findings, 'over rating', tag.part, [], `${tag.part} carries ${ampsText(now.amps)}, above its rated current of ${ampsText(figures.amps)}. An inductor rated for more, or less current through it, keeps it in its rating.`);
			} else if (tag.role === 'supply' && figures?.is === 'supply' && figures.amps !== undefined && now.amps > figures.amps * OVER && !this.said.has(over)) {
				// Where a winding's current that follows each pulse of a slow wave makes most of it, the message says so (D211).
				const winding = state ? this.windingSays(state, at, now.amps) : undefined;
				this.find(findings, 'over rating', tag.part, [], `${tag.part} gives ${ampsText(now.amps)}, above its most current of ${ampsText(figures.amps)}. ${winding ?? 'A supply that gives more, or less on it, keeps it in its rating.'}`);
			} else if (tag.role === 'mosfet' && !this.said.has(over)) {
				const mosfet = this.actuated.mosfets.find(each => each.part.name === tag.part)!;
				if (mosfet.amps !== undefined && now.amps > mosfet.amps * OVER) {
					this.find(findings, 'over rating', tag.part, [], `${tag.part} carries ${ampsText(now.amps)}, above its most current of ${ampsText(mosfet.amps)}. A MOSFET made for more, or less on it, keeps it in its rating.`);
				}
			} else if (tag.role === 'heater' && !this.said.has(over)) {
				// A heater above the power it is made for (docs/specs/world-running.md, "What is found").
				const heater = this.actuated.heaters.find(each => each.part.name === tag.part)!;
				if (heater.rating !== undefined && (now.watts ?? 0) > heater.rating * OVER) {
					const model = heater.part.model as Extract<BaseHalfBoardModel, { is: 'heater' }>;
					const made = model.watts !== undefined && model.volts !== undefined ? `, made for ${wattsText(model.watts)} at ${voltsText(model.volts)}` : model.watts === undefined ? `, the power of its ${voltsText(model.volts!)} across its ${figure(heater.ohms)} ohms` : '';
					const across = element.is === 'resistor' ? (volt(element.a) ?? 0) - (volt(element.b) ?? 0) : 0;
					this.find(findings, 'over rating', tag.part, [], `${tag.part} turns ${wattsText(now.watts!)} into heat with ${voltsText(Math.abs(across))} across it, above its rating of ${wattsText(heater.rating)}${made}. A heater made for the voltage it is given, or a lower supply, keeps it in its rating.`);
				}
			}
		}
		// What its input takes and what a diode carries (D187).
		this.rateInputs(placed, currents, volt, plan, findings);
		// An output of a bridge above its most current: a motor that is held draws most.
		this.actuated.bridges.forEach(({ part, amps }, bridge) => {
			if (amps === undefined) {
				return;
			}
			for (const pin of plan.bridgePins[bridge]) {
				const carries = plan.pinAmps[pin];
				if (carries > amps * OVER && !this.said.has(`over|${part.name}`)) {
					this.find(findings, 'over rating', part.name, [], `${part.name}.${plan.pins[pin].pin} carries ${ampsText(carries)}, above the most current of an output of the bridge, ${ampsText(amps)}. A bridge made for more, or a motor that draws less, keeps it in its rating: a motor draws most while its shaft is held.`);
				}
			}
		});

		this.drivers.forEach((driver, index) => {
			const chip = driver.chip;
			if (!chip || !plan.drives[index]) {
				return;
			}
			const part = driver.part;
			const figures = chip.figures;
			const own = this.chips[index]!;
			const sums = { vcc: plan.vcc[index], gnd: plan.gnd[index] };
			const vcc = volt(own.vcc), gnd = volt(own.gnd);
			const supply = vcc !== undefined && gnd !== undefined ? vcc - gnd : undefined;
			// Its supply against what its clock needs, by its data sheet's safe operating area: what is within it says nothing.
			// A chip below the least supply that runs it does not run, and is no `low supply` (D187); nor one at or below the level
			// at which its brown-out detector holds it in reset (D245).
			const brownOut = part.model.is === 'chip' ? baseHalfBoardBrownOut(part.model.chip, part.model.fuses) : undefined;
			if (part.model.is === 'chip' && supply !== undefined && supply >= BASEHALF_BOARD_CHIP_RUN_VOLTS - 1e-9 && !(brownOut && supply <= brownOut.falls + 1e-9) && (own.least === undefined || Math.max(0, supply) < own.least - 1e-9) && !this.said.has(own.low)) {
				const message = lowSupply(part.name, part.model.clock, Math.max(0, supply), figures);
				if (message) {
					this.find(findings, 'low supply', `${part.name}.${driver.vcc}`, [`${part.name}.${driver.vcc}`], message);
				}
			}
			// Its supply pins: the current of each, and the voltage between them.
			const atVcc: string[] = [];
			if (Math.abs(sums.vcc) > figures.supplyAmpsMost * OVER) {
				atVcc.push(`carries ${ampsText(Math.abs(sums.vcc))}, above its absolute maximum of ${ampsText(figures.supplyAmpsMost)}: its own current and what its pins give from it. Less from its pins keeps it in its rating`);
			}
			if (supply !== undefined && supply > figures.supplyVoltsMost * OVER) {
				atVcc.push(`is at ${voltsText(supply)} above its GND, more than its absolute maximum of ${voltsText(figures.supplyVoltsMost)}. A regulator in front of it, of ${voltsText(figures.supplyVoltsRun)} or less, keeps it in its rating`);
			}
			if (atVcc.length > 0) {
				this.find(findings, 'over rating', `${part.name}.${driver.vcc}`, [`${part.name}.${driver.vcc}`], `${part.name}.${driver.vcc} ${atVcc.join('. It ')}.`);
			}
			if (supply !== undefined && supply > figures.supplyVoltsRun * OVER && !(supply > figures.supplyVoltsMost * OVER)) {
				// Above the supply its data sheet runs it at, and within its absolute maximum: said beside it, and no finding.
				this.say(part.name, 'supply', `From ${seconds(at)} s its supply of ${voltsText(supply)} is above the ${voltsText(figures.supplyVoltsRun)} at which its data sheet runs it, and within its absolute maximum of ${voltsText(figures.supplyVoltsMost)}: the data sheet promises its figures only up to ${voltsText(figures.supplyVoltsRun)}.`, true);
			}
			if (Math.abs(sums.gnd) > figures.supplyAmpsMost * OVER) {
				this.find(findings, 'over rating', `${part.name}.GND`, [`${part.name}.GND`], `${part.name}.GND carries ${ampsText(Math.abs(sums.gnd))}, above its absolute maximum of ${ampsText(figures.supplyAmpsMost)}: its own current and what its pins take to it. Less into its pins keeps it in its rating.`);
			}
			// Each pin the part names: its current, and its voltage.
			const recommended = own.recommended;
			for (const pinIndex of plan.pinsOf[index]) {
				const { pin, where, note } = plan.pins[pinIndex];
				const amps = plan.pinAmps[pinIndex];
				if (amps > figures.pinAmpsMost * OVER) {
					this.find(findings, 'over rating', where, [where], `${where} carries ${ampsText(amps)}, above its absolute maximum of ${ampsText(figures.pinAmpsMost)}. More resistance in what it drives keeps it at its recommended ${ampsText(recommended)} or less.`);
				} else if (amps > recommended * OVER && !this.said.has(note)) {
					this.said.add(note);
					this.saying?.said.push(note);
					this.saying?.pinNotes.push([part.name, pin]);
					const notes = this.pinNotes.get(part.name) ?? new Map<string, string>();
					this.pinNotes.set(part.name, notes);
					notes.set(pin, `Above its recommended ${ampsText(recommended)} at ${voltsText(driver.nominal)} from ${seconds(at)} s, ${figures.pinAmpsMost < Infinity ? `and within its absolute maximum of ${ampsText(figures.pinAmpsMost)}` : 'where its data sheet gives no absolute maximum of a pin\'s current'}: the data sheet gives the pin's levels only up to its recommended current.`);
				}
			}
			// Each group of its pins whose currents its data sheet sums: what they sink together, and what they source.
			for (const [group, of] of (figures.groups ?? []).entries()) {
				const sums = { sink: 0, source: 0 };
				for (const { index: element, sinks } of plan.groups[index][group]) {
					const amps = Math.max(0, currents[element]);
					if (sinks) {
						sums.sink += amps;
					} else {
						sums.source += amps;
					}
				}
				for (const way of ['sink', 'source'] as const) {
					if (sums[way] > of.amps * OVER) {
						this.say(part.name, `group|${group}|${way}`, `From ${seconds(at)} s its pins ${baseHalfBoardGroupWords(of.of)} ${way} ${ampsText(sums[way])} together, above the ${ampsText(of.amps)} its data sheet gives that group: the data sheet gives the levels of those pins only within it.`, true);
					}
				}
			}
			if (supply === undefined || gnd === undefined) {
				return;
			}
			for (const [pin, node] of own.pins) {
				const value = volt(node);
				if (value === undefined) {
					continue;
				}
				if (value - gnd > supply + figures.pinVoltsBeyond + 1e-9) {
					const where = `${part.name}.${pin}`;
					this.find(findings, 'over rating', where, [where], `${where} is at ${voltsText(value - gnd)}, above its absolute maximum of ${voltsText(supply + figures.pinVoltsBeyond)}, its supply of ${voltsText(supply)} and ${voltsText(figures.pinVoltsBeyond)}. A divider, or a part that shifts the level, keeps it at its supply or below.`);
				} else if (value - gnd < -figures.pinVoltsBeyond - 1e-9) {
					const where = `${part.name}.${pin}`;
					this.find(findings, 'over rating', where, [where], `${where} is at ${voltsText(value - gnd)} from its GND, below its absolute maximum of -${voltsText(figures.pinVoltsBeyond)}. A diode or a divider that keeps it at its ground or above keeps it in its rating.`);
				}
			}
		});
	}

	/**
	 * Holds the input of each regulator and each motor and step driver to the
	 * most voltage it takes, and each diode to its rated current forward and
	 * its most voltage backward (D187): `over rating` at the part, with the
	 * figure and, where the model gives none, whose data sheet it is from.
	 */
	private rateInputs(placed: readonly IPlaced[], currents: readonly number[], volt: (node: string) => number | undefined, plan: IRecordPlan, findings: IBaseHalfBoardCurrentsFinding[]): void {
		const nodeOf = (part: IBaseHalfBoardCircuitPart, pin: string) => part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
		// Each input is held to the part's own most voltage alone: a part that gives none is held to none (D196).
		for (const { part, input, most, fix } of this.inputs) {
			const high = volt(nodeOf(part, input)), low = volt(nodeOf(part, 'GND'));
			if (high === undefined || low === undefined || !(high - low > most + 1e-9) || this.said.has(`over|${part.name}`)) {
				continue;
			}
			this.find(findings, 'over rating', part.name, [], `${part.name} has ${voltsText(high - low)} on its ${input === 'VIN' ? 'input' : input} over its GND, above the ${voltsText(most)} of its "inputVolts". ${fix}`);
		}
		for (const index of plan.diodes) {
			const { element, tag } = placed[index];
			const diode = this.diodes.get(tag.part);
			if (!diode || element.is !== 'light' || this.said.has(plan.overs[index])) {
				continue;
			}
			const slot = plan.partOf[index];
			const forward = plan.set[slot] ? plan.amps[slot] : currents[index];
			const anode = volt(element.a), cathode = volt(element.k);
			const backward = anode !== undefined && cathode !== undefined ? cathode - anode : 0;
			if (diode.amps !== undefined && forward > diode.amps * OVER) {
				this.find(findings, 'over rating', tag.part, [], `${tag.part} carries ${ampsText(forward)} forward, above its rated ${ampsText(diode.amps)}. A diode made for more, or less current through it, keeps it in its rating.`);
			} else if (diode.reverseVolts !== undefined && backward > diode.reverseVolts + 1e-9) {
				this.find(findings, 'over rating', tag.part, [], `${tag.part} has ${voltsText(backward)} across it backward, above the ${voltsText(diode.reverseVolts)} it takes. A diode made for more reverse voltage keeps it in its rating.`);
			}
		}
	}

	/**
	 * What the figures show of a supply over its rating where a winding's
	 * current makes most of it, rising within a pulse toward what its way
	 * gives it at rest (D211): the winding, its current and its rest, how long
	 * the pulse has lasted against its time constant (its inductance over the
	 * resistance of its way), and the fix, a wave whose pulses are short
	 * beside it, which carries their mean. Nothing where no winding does.
	 */
	private windingSays(state: IState, at: number, supplied: number): string | undefined {
		const dynamics = state.dynamics;
		if (!dynamics) {
			return undefined;
		}
		const { x } = this.stateAt(state, at);
		const nu = this.units.length;
		let best: { readonly name: string; readonly amps: number; readonly rest: number; readonly tau: number } | undefined;
		dynamics.windings.forEach((winding, m) => {
			const place = dynamics.ways.groupOf[nu + m];
			if (!dynamics.ways.carried[m] || place < 0 || this.windingParts[m].role === 'supply') {
				return;
			}
			const group = dynamics.ways.groups[place];
			const row = group.members.indexOf(nu + m);
			const tau = -group.h[row * group.members.length + row] * winding.henries;
			const amps = Math.abs(x[nu + m]);
			if (amps >= supplied / 2 && tau > 0 && (!best || amps > best.amps)) {
				best = { name: winding.part, amps, rest: Math.abs(dynamics.rest[nu + m]), tau };
			}
		});
		const pulse = at - this.statesAt;
		if (!best || !(pulse >= best.tau)) {
			return undefined;
		}
		const { name, amps, rest, tau } = best;
		const ms = (value: number) => `${figure(value * 1000)} ms`;
		const hertz = 10 / tau;
		return `${ampsText(amps)} of it is ${name}'s winding, whose current rose toward the ${ampsText(rest)} its way gives it at rest through this pulse of ${ms(pulse)}, longer than its time constant of ${ms(tau)}, its inductance over the resistance of its way: it follows each pulse of the wave that drives it, rather than their mean. A wave whose pulses are short beside ${ms(tau)}, as one of ${hertz >= 1000 ? `${figure(hertz / 1000)} kHz` : `${figure(hertz)} Hz`} or more, carries their mean, which a duty that rises slowly keeps low; or a supply that gives more.`;
	}

	/**
	 * The fix of a light above its most current: the resistance in series
	 * that keeps it there from the voltage across its way while it carries
	 * nothing, which the circuit without the light gives. What drives the way
	 * is taken to have no resistance of its own. Where one resistor alone is
	 * on its way, that resistor is named.
	 */
	private lightFix(placed: readonly { readonly element: BaseHalfBoardDcElement; readonly tag: ITag }[], index: number, light: Extract<BaseHalfBoardDcElement, { is: 'light' }>, amps: number): string {
		const drive = this.driveOf(placed, index, light);
		const atMost = ampsText(amps);
		// What its curve has at its most current.
		const rated = baseHalfBoardLightVolts(light.curve, amps);
		if (drive === undefined || !(drive > rated)) {
			return `Less current through it, by a resistor in series, keeps it at ${atMost}.`;
		}
		const needed = upToTwoFigures((drive - rated) / amps);
		const own = placed[index].tag.part;
		const alone = this.resistorAlone(light, own);
		if (alone !== undefined) {
			return `${alone.name} is ${figure(alone.ohms)} ohms: at ${needed} ohms or more it keeps ${own} at ${atMost}.`;
		}
		return `A resistor of at least ${needed} ohms in series with ${own} keeps it at ${atMost}.`;
	}

	/**
	 * What is said of a light that its levels light and that carries less
	 * than it takes to be seen (docs/specs/board-running.md, "What is too
	 * little"): its current, the voltage that drives its way, its voltage at
	 * 1 mA and at 20 mA, and the fix. Where the voltage that drives its way is
	 * below its voltage at 1 mA, the voltage is too low for it; otherwise the
	 * resistance on its way keeps it below, and the resistor alone on its way
	 * is named with the ohms at which it carries 1 mA.
	 */
	private dimMessage(placed: readonly { readonly element: BaseHalfBoardDcElement; readonly tag: ITag }[], index: number, solution: IBaseHalfBoardDcSolution): string {
		const light = placed[index].element as Extract<BaseHalfBoardDcElement, { is: 'light' }>;
		const own = placed[index].tag.part;
		const amps = solution.amps[index];
		const seen = baseHalfBoardLightVolts(light.curve, BASEHALF_BOARD_LIGHT_LIT);
		const forward = baseHalfBoardLightVolts(light.curve, BASEHALF_BOARD_LIGHT_AT);
		const drive = this.driveOf(placed, index, light) ?? 0;
		const said = `${own} carries ${amps > 0 ? ampsText(amps) : 'no current'} while its levels light it, less than the ${ampsText(BASEHALF_BOARD_LIGHT_LIT)} at which a light is seen`;
		const forwardText = `(its forward voltage is ${voltsText(forward)} at ${ampsText(BASEHALF_BOARD_LIGHT_AT)})`;
		if (!(drive > seen)) {
			return `${said}: the ${voltsText(drive)} that drives its way is below the ${voltsText(seen)} it takes at ${ampsText(BASEHALF_BOARD_LIGHT_LIT)} ${forwardText}. A light of a lower forward voltage, a higher supply, or a transistor that drives it from a higher supply lights it.`;
		}
		const resisted = `${said}: the ${voltsText(drive)} that drives its way is more than the ${voltsText(seen)} it takes at ${ampsText(BASEHALF_BOARD_LIGHT_LIT)} ${forwardText}, and the resistance on its way keeps it below.`;
		// The resistance of its way, from what drives it and what it carries now; and what of it may stay for 1 mA.
		const across = (solution.volts.get(light.a) ?? 0) - (solution.volts.get(light.k) ?? 0);
		const alone = this.resistorAlone(light, own);
		if (alone !== undefined && amps > 0) {
			const ohms = downTo(alone.ohms - ((drive - across) / amps - (drive - seen) / BASEHALF_BOARD_LIGHT_LIT), 2);
			if (ohms > 0) {
				return `${resisted} ${alone.name} is ${figure(alone.ohms)} ohms: at ${ohms} ohms or less ${own} carries ${ampsText(BASEHALF_BOARD_LIGHT_LIT)}.`;
			}
		}
		return `${resisted} Less resistance on its way lights it.`;
	}

	/** The voltage across a light's way while it carries nothing, as the circuit without it has it: nothing where no source reaches both its sides. */
	private driveOf(placed: readonly { readonly element: BaseHalfBoardDcElement; readonly tag: ITag }[], index: number, light: Extract<BaseHalfBoardDcElement, { is: 'light' }>): number | undefined {
		const without = solveBaseHalfBoardDc(placed.filter((_, other) => other !== index).map(each => each.element));
		const a = without.solution?.volts.get(light.a), k = without.solution?.volts.get(light.k);
		if (a !== undefined && k !== undefined) {
			return a - k;
		}
		// A side that nothing reaches without it, as the node between two lights in a row: the voltage across a resistance in its
		// place that carries next to nothing, so that the other lights of its way are at the voltage at which they begin to
		// conduct (D232).
		const open = solveBaseHalfBoardDc(placed.map((each, other) => other === index ? { is: 'resistor' as const, a: light.a, b: light.k, ohms: OPEN_OHMS } : each.element));
		const openA = open.solution?.volts.get(light.a), openK = open.solution?.volts.get(light.k);
		return openA !== undefined && openK !== undefined ? openA - openK : undefined;
	}

	/** A resistor alone on a light's way: between the light and a net of no other part, with its ohms. */
	private resistorAlone(light: Extract<BaseHalfBoardDcElement, { is: 'light' }>, own: string): { readonly name: string; readonly ohms: number } | undefined {
		const name = [light.a, light.k].map(node => this.onNode.get(node) ?? []).filter(on => on.length === 2)
			.map(on => on.find(pin => pin.slice(0, pin.indexOf('.')) !== own)?.split('.')[0])
			.find(part => part !== undefined && this.electrical.parts.get(part)?.is === 'resistor');
		const figures = name === undefined ? undefined : this.electrical.parts.get(name);
		return name !== undefined && figures?.is === 'resistor' ? { name, ohms: figures.ohms } : undefined;
	}

	/** A finding at a place, once. */
	private find(findings: IBaseHalfBoardCurrentsFinding[], kind: IBaseHalfBoardCurrentsFinding['kind'], where: string, pins: readonly string[], message: string): void {
		const key = `${kind === 'over rating' ? 'over' : kind}|${where}`;
		if (!this.said.has(key)) {
			this.said.add(key);
			this.saying?.said.push(key);
			findings.push({ kind, where, message, pins });
		}
	}

	/**
	 * What is said beside a MOSFET that never conducted in the run, whose gate
	 * is on a pin of the chip, or reaches one through resistors, that the
	 * firmware never made an output (docs/specs/world-running.md, "A MOSFET",
	 * D190): by the MOSFET's name. A pin that drove low the whole run is the
	 * firmware's choice, and is said nothing of.
	 */
	private undrivenGates(): ReadonlyMap<string, string> {
		const said = new Map<string, string>();
		const chip = this.circuit.parts.find(part => part.model.is === 'chip');
		const pins = this.chipPins;
		if (!chip || !pins) {
			return said;
		}
		const nodeOf = (part: IBaseHalfBoardCircuitPart, pin: string) => part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
		// What is on each net: a way goes on from a net only through its resistors, and only from a net that holds nothing but
		// resistors, the chip's own pins, and gates.
		const on = new Map<string, { readonly part: IBaseHalfBoardCircuitPart; readonly pin: string }[]>();
		for (const part of this.circuit.parts) {
			for (const [pin, node] of part.nodes) {
				on.set(node, [...on.get(node) ?? [], { part, pin }]);
			}
		}
		const passes = (node: string) => (on.get(node) ?? []).every(({ part, pin }) => part.model.is === 'resistor' || (part === chip && pins.includes(pin)) || (part.model.is === 'mosfet' && pin === 'G'));
		for (const { part, volts } of this.actuated.mosfets) {
			if (this.everConducted.has(part.name)) {
				continue;
			}
			const reached: string[] = [];
			const seen = new Set<string>();
			const ways = [nodeOf(part, 'G')];
			for (let node = ways.pop(); node !== undefined; node = ways.pop()) {
				if (seen.has(node)) {
					continue;
				}
				seen.add(node);
				for (const each of on.get(node) ?? []) {
					if (each.part === chip && pins.includes(each.pin)) {
						reached.push(each.pin);
					} else if (each.part.model.is === 'resistor' && passes(node)) {
						const other = nodeOf(each.part, each.pin === '1' ? '2' : '1');
						if (passes(other) || (on.get(other) ?? []).some(({ part: there, pin }) => there === chip && pins.includes(pin))) {
							ways.push(other);
						}
					}
				}
			}
			if (reached.length === 0 || reached.some(pin => this.drove.has(pin))) {
				continue;
			}
			const named = [...new Set(reached)].map(pin => `${chip.name}.${pin}`);
			const gate = this.volts(nodeOf(part, 'G')), source = this.volts(nodeOf(part, 'S'));
			const stayed = gate !== undefined && source !== undefined && this.joined(nodeOf(part, 'G'), nodeOf(part, 'S')) ? `at ${voltsText(gate - source)}` : 'held by nothing over its source';
			said.set(part.name, `Its gate is driven from ${listed(named)}, which the firmware never made ${named.length === 1 ? 'an output' : 'outputs'} in the run: the gate stayed ${stayed}, below the ${voltsText(volts)} from which it conducts, and it never conducted.`);
		}
		return said;
	}

	/** A note beside a part, once for each thing it says. */
	private say(part: string, what: string, note: string, when: boolean): void {
		const key = `say|${what}|${part}`;
		if (when && !this.said.has(key)) {
			this.said.add(key);
			this.notes.set(part, [...this.notes.get(part) ?? [], note]);
			this.saying?.said.push(key);
			this.saying?.notes.push(part);
		}
	}

	/** Ends the count at the end of the run, and says what the currents were. */
	/**
	 * The least and the most voltage of each net a part's pin is on, with what
	 * the capacitors and windings carry at this moment (D247), each at the
	 * first time it came to it: where the voltages change within a state, where
	 * it is beyond them to the three figures a report gives, as a part's most.
	 */
	private recordNets(state: IState, at: number, wound: boolean): void {
		const volt = this.voltOf(state, at);
		const below = (volts: number, than: number) => wound ? volts < than && figure(volts) < figure(than) : volts < than;
		for (const net of this.netsOfPins) {
			const raw = volt(net);
			if (raw === undefined) {
				continue;
			}
			// To a thousand-millionth of a volt, as the solve works a voltage out.
			const volts = Math.round(raw * 1e9) / 1e9;
			const kept = this.netVolts.get(net);
			if (!kept) {
				this.netVolts.set(net, { least: volts, leastAt: at, most: volts, mostAt: at });
				continue;
			}
			if (below(volts, kept.least)) {
				kept.least = volts;
				kept.leastAt = at;
			}
			if (below(-volts, -kept.most)) {
				kept.most = volts;
				kept.mostAt = at;
			}
		}
	}
	private readonly netVolts = new Map<string, { least: number; leastAt: number; most: number; mostAt: number }>();
	/** The nets a part's pin is on, in the order of the file. */
	private get netsOfPins(): readonly string[] {
		return this.netsOfPinsKept ??= this.circuit.nets.filter(net => this.circuit.parts.some(part => [...part.nodes.values()].includes(net)));
	}
	private netsOfPinsKept: readonly string[] | undefined;

	report(ran: number): IBaseHalfBoardRunCurrents {
		if (!this.worked) {
			const unknown = this.electrical.unknown;
			return { note: `${listed(unknown)} ${unknown.length === 1 ? 'has' : 'have'} no "value", so ${unknown.length === 1 ? 'its' : 'their'} ohms are not known and no current is worked out: give ${unknown.length === 1 ? 'it' : 'each'} its ohms, as "value": "330".` };
		}
		this.leave(ran);
		this.since = ran;
		const supplies: Record<string, IBaseHalfBoardRunSupplyCurrent> = {};
		this.supplies.forEach((part, index) => {
			const most = this.most.get(part.name) ?? { amps: 0, watts: undefined, at: undefined };
			const average = ran > 0 && this.workedTime > 0 ? this.charge[index] / this.workedTime : undefined;
			const figures = this.electrical.parts.get(part.name);
			const capacity = figures?.is === 'supply' ? figures.capacity : undefined;
			// Its most where it is the pulse of the board's capacitors charging through its lead, with its width (D211).
			const pulse = this.leadPulses.get(part.name);
			const note = pulse && most.at !== undefined && pulse.at === most.at
				? `Its most is a pulse as the board's capacitors charge through its lead: ${ampsText(pulse.amps)} at ${seconds(pulse.at)} s${pulse.width !== undefined ? `, above half of it for ${microseconds(pulse.width)}` : ''}.`
				: undefined;
			// A battery lasts what it holds at the start over its average; one with a curve says what it holds at the end and its
			// open-circuit voltage then (D243).
			const holds = part.model.is === 'supply' && part.model.charge !== undefined ? part.model.charge : capacity;
			const cell = this.cells.find(each => each.index === index);
			const given = cell && cell.given + this.charge[index] * BASEHALF_BOARD_MILLIAMPERE_HOURS;
			supplies[part.name] = {
				amps: figure(most.amps), ...most.at !== undefined ? { at: seconds(most.at) } : {},
				...average !== undefined ? { average: figure(average) } : {},
				...average !== undefined && average > 0 && holds !== undefined ? { hours: figure(holds / (average * 1000)) } : {},
				...cell && given !== undefined && capacity !== undefined ? { charge: figure(Math.max(0, capacity - given)) } : {},
				...cell && given !== undefined ? { volts: figure(cell.highest * baseHalfBoardBatteryVolts(cell.curve, given) / cell.curve[0][1]) } : {},
				...this.limited.has(part.name) ? { limited: seconds(this.limited.get(part.name)!) } : {},
				...note ? { note } : {}
			};
		});
		const parts: Record<string, IBaseHalfBoardRunPartCurrent> = {};
		const gates = this.undrivenGates();
		for (const part of this.circuit.parts) {
			if (part.model.is === 'supply') {
				continue;
			}
			const most = this.most.get(part.name) ?? { amps: 0, watts: undefined, at: undefined };
			const heats = part.model.is === 'resistor' || part.model.is === 'led' || part.model.is === 'regulator' || part.model.is === 'heater' || part.model.is === 'thermistor'
				|| (part.model.is === 'inductor' && (part.model.ohms ?? 0) > 0);
			const pins: Record<string, IBaseHalfBoardRunPinCurrent> = {};
			for (const [pin, of] of this.pinsMost.get(part.name) ?? []) {
				const note = this.pinNotes.get(part.name)?.get(pin);
				if (of.amps > 0) {
					pins[pin] = { amps: figure(of.amps), ...of.at !== undefined ? { at: seconds(of.at) } : {}, ...note ? { note } : {} };
				}
			}
			const notes = [...this.notes.get(part.name) ?? []];
			const off = this.heldOff.get(part.name);
			if (off && off.spans.length > 0) {
				notes.push(heldOffNote(off.why, off.since, off.spans, ran));
			}
			const gate = gates.get(part.name);
			if (gate) {
				notes.push(gate);
			}
			// A MOSFET's heat: the most it had in a state, and its junction then (D191).
			const mosfet = part.model.is === 'mosfet' ? this.mosfetHeat?.report(part.name) : undefined;
			if (mosfet?.note) {
				notes.push(mosfet.note);
			}
			// The most energy a winding gave it in one avalanche (D211).
			const avalanche = this.avalanches.get(part.name);
			if (avalanche) {
				notes.push(`At a turn-off it took the energy of ${avalanche.winding}'s winding in avalanche, ${joulesText(avalanche.energy)} at most, at ${seconds(avalanche.at)} s: at its ${voltsText(avalanche.volts)} from ${ampsText(avalanche.amps)}.`);
			}
			// A regulator above its rated current only at a moment, as the capacitors on its output charge through it (D211).
			const regulator = part.model.is === 'regulator' ? this.electrical.parts.get(part.name) : undefined;
			if (regulator?.is === 'regulator' && regulator.rated !== undefined && most.at !== undefined && most.amps > regulator.rated * OVER && !this.regulatorsOver.has(part.name)) {
				notes.push(`It gave ${ampsText(most.amps)} at ${seconds(most.at)} s, above the ${ampsText(regulator.rated)} it gives for good: what it gives at a moment, as the capacitors on its output charge through it, is held to no rating, and the run does not follow its own limit of its current, which holds it lower in the part.`);
			}
			const hottest = part.model.is === 'regulator' ? this.junctions.most(part.name) : undefined;
			// A diode's largest pulse held by its I2t, within it (D240).
			const pulse = this.surges.mostOf(part.name);
			const surge = this.surges.rating(part.name);
			if (pulse && surge && pulse.passed === undefined) {
				notes.push(surgeNote(pulse, surge));
			}
			// A diode a winding's current went on through: the most of its mean over a second (D211).
			const mean = this.diodeMeans.get(part.name)?.most;
			parts[part.name] = {
				amps: figure(most.amps),
				...heats && most.watts !== undefined && most.amps > 0 ? { watts: figure(most.watts) } : {},
				...mosfet ? { watts: mosfet.watts, ...mosfet.junction !== undefined ? { junction: mosfet.junction } : {} } : {},
				// A regulator's junction followed over time: the hottest it was (D241).
				...hottest ? { junction: figure(hottest.celsius) } : {},
				...most.at !== undefined ? { at: seconds(most.at) } : {},
				...mean ? { mean: { amps: figure(mean.amps), from: mean.from } } : {},
				...Object.keys(pins).length > 0 ? { pins } : {},
				...notes.length > 0 ? { note: notes.join(' ') } : {}
			};
		}
		const unworked = seconds(this.unworkedTime);
		const said: string[] = [];
		if (unworked > 0) {
			said.push(`For ${unworked} s of the run the circuit was in states whose currents are not worked out, and they are left out of the averages.`);
		}
		// The pins of nets with pours whose copper was not measured, for want of the board's copper (D191).
		const unmeasured = this.copperHold?.notMeasured() ?? [];
		if (unmeasured.length > 0) {
			said.push(`The copper of a net with a pour at ${listed(unmeasured)} was not measured against ${unmeasured.length === 1 ? 'its' : 'their'} current: the board's copper was not drawn for the run.`);
		}
		// The voltage of each net a part's pin is on that a source reached, over the 0 V its island's voltages are over (D247).
		const nets: Record<string, IBaseHalfBoardRunNetVolts> = {};
		for (const net of this.netsOfPins) {
			const kept = this.netVolts.get(net);
			if (kept) {
				nets[net] = figure(kept.least) === figure(kept.most) ? { volts: figure(kept.most) }
					: { least: figure(kept.least), leastAt: seconds(kept.leastAt), most: figure(kept.most), mostAt: seconds(kept.mostAt) };
			}
		}
		return {
			supplies, parts,
			...Object.keys(nets).length > 0 ? { nets } : {},
			...said.length > 0 ? { note: said.join(' ') } : {}
		};
	}
}

/** How many spans of a regulator held off a note names, before it says how many more there were. */
const HELD_OFF_SPANS = 5;

/**
 * What is said of a regulator that its enable held off (D187): from when, as
 * before, where it was so from then to the end of the run, and otherwise the
 * spans it was so, the first few of them; with what its enable was when it
 * was first so, at `since`.
 */
function heldOffNote(why: IEnableOff, since: number, spans: readonly (readonly [number, number | undefined])[], ran: number): string {
	const held = why.volts === undefined ? 'held by nothing' : `at ${voltsText(why.volts)}`;
	if (spans.length === 1 && spans[0][1] === undefined) {
		return `From ${seconds(spans[0][0])} s it gives nothing: its enable ${why.pin} is ${held}, below the ${voltsText(why.from)} from which it gives.`;
	}
	const said = spans.slice(0, HELD_OFF_SPANS).map(([from, to]) => `from ${seconds(from)} s to ${seconds(to ?? ran)} s`);
	const more = spans.length - said.length;
	const list = said.length === 1 ? said[0] : `${said.slice(0, -1).join(', ')}${more > 0 ? ',' : ', and'} ${said[said.length - 1]}`;
	return `It gives nothing ${list}${more > 0 ? `, and ${more} times more` : ''}: its enable ${why.pin} is below the ${voltsText(why.from)} from which it gives, ${held} at ${seconds(since)} s.`;
}

/**
 * What is said of a microcontroller whose supply is below what its clock
 * needs (docs/specs/board-running.md, "What is too little"), with the fix: a
 * clock the supply allows, where one does, or the supply the clock needs.
 * Nothing for a chip within its safe operating area.
 */
function lowSupply(name: string, clock: number, supply: number, figures: IBaseHalfBoardChipFigures): string | undefined {
	const least = baseHalfBoardLeastSupply(figures, clock);
	const fastest = figures.speed[figures.speed.length - 1];
	if (least === undefined) {
		return `${name} runs at ${megahertz(clock)}, above the ${megahertz(fastest[0])} at which its data sheet runs it from ${voltsText(fastest[1])}: no supply keeps it within its data sheet at that clock. A clock of ${megahertz(fastest[0])} or less does.`;
	}
	if (!(supply < least - 1e-9)) {
		return undefined;
	}
	const needed = upToThreeFigures(least);
	const most = baseHalfBoardMostClock(figures, supply);
	const fix = most === undefined
		? `No clock of it runs on ${voltsText(supply)}: a supply of ${needed} V or more keeps it within its data sheet.`
		: `A clock of ${downTo(most / 1e6, 3)} MHz or less, or a supply of ${needed} V or more, keeps it within its data sheet.`;
	return `${name} runs at ${megahertz(clock)} on ${voltsText(supply)}, below the ${needed} V its data sheet asks at that clock. ${fix}`;
}

/** The fix of a resistor over its heat: the smallest size of the table that takes it. */
function resistorFix(watts: number): string {
	const size = [...BASEHALF_BOARD_RESISTOR_WATTS].filter(([name, rated]) => name !== 'axial' && rated >= watts).sort((a, b) => a[1] - b[1])[0];
	return size
		? `One in a ${size[0]}, which takes ${wattsText(size[1])}, or another made for ${wattsText(watts)} or more, keeps it in its rating.`
		: `It needs a resistor made for ${wattsText(watts)} or more, more than the sizes of the table take.`;
}
