/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardLevel, BaseHalfBoardModel, BaseHalfBoardPinState, IBaseHalfBoardCircuit, IBaseHalfBoardCircuitPart, baseHalfBoardBridgeChannels } from './basehalfBoardCircuit.js';
import { BaseHalfBoardHeat } from './basehalfBoardHeat.js';
import { IBaseHalfBoardRunSteady } from './basehalfBoardSteady.js';
import { BASEHALF_BOARD_AMBIENT, BASEHALF_BOARD_ZERO_OHMS } from './basehalfBoardRatings.js';

/**
 * The actuators of a board and the parts a world senses
 * (docs/specs/world-running.md, "Actuators on a board"): their figures with
 * the defaults of the specification, what each does as a model alone (a DC
 * motor's speed from the voltage across it, a bridge's truth table, a step
 * driver's microsteps, a servo's angle from a pulse, an encoder's
 * contacts), and the state a run keeps of them. This is the one place where
 * a part's state follows time: a motor's speed, a servo's angle, and a
 * body's temperature (basehalfBoardHeat.ts) are followed here from one
 * moment to the next. Nothing here knows a world: a world hears each move of
 * an actuator through `IBaseHalfBoardRunWorld`, and answers how far it goes.
 */

/** The models of this part, as `is` names them. */
export const BASEHALF_BOARD_ACTUATOR_MODELS = ['motor', 'bridge', 'stepper', 'servo', 'mosfet', 'potentiometer', 'encoder'] as const;

/** The fields of each, beside `is`. */
export const BASEHALF_BOARD_ACTUATOR_FIELDS: Readonly<Record<typeof BASEHALF_BOARD_ACTUATOR_MODELS[number], readonly string[]>> = {
	// A fan names the body it cools and the loss it adds to it (docs/specs/world-running.md, "Heat").
	// Its winding's inductance, and the most voltage of a driver's motor supply (D187).
	// Under physics, its stall torque from its data sheet and the most its gearbox takes (D193).
	// Its mass, which the object of the world that is its body weighs (D196).
	motor: ['volts', 'rpm', 'stall', 'noLoad', 'seconds', 'cools', 'loss', 'henries', 'torque', 'rated', 'mass'],
	// The drop of its switches' diodes at the current it is given at, by which a winding's current goes on through it along
	// their curve (D196, D206).
	bridge: ['ohms', 'amps', 'inputVolts', 'diodeVolts', 'diodeAmps', 'table', 'source', 'sink'],
	// Under physics, its holding torque, its rotor, and its detent torque (D193); its coils' resistance, inductance, and rated
	// current, and the current its driver holds each at, by which its torque falls with its speed (D238).
	stepper: ['steps', 'microsteps', 'limit', 'rated', 'ohms', 'henries', 'inputVolts', 'torque', 'inertia', 'detent', 'mass'],
	// Under physics, its stall torque and its rotor through its gears (D193); its dead band, the change of its pulse within which it
	// does not move (D214); its motor's currents at its voltage, and its electronics' (D236).
	servo: ['pulse', 'angle', 'speed', 'volts', 'stall', 'noLoad', 'idle', 'torque', 'inertia', 'mass', 'deadBand'],
	// Its heat: the time it takes to switch, its junction's most, and the heat it takes (D191); its pulsed drain current and its
	// width (D206); its body diode's drop at a current, its drain's breakdown voltage, and the energy it takes in one avalanche
	// (D211).
	mosfet: ['volts', 'ohms', 'amps', 'switching', 'junction', 'watts', 'pulse', 'pulseSeconds', 'diodeVolts', 'diodeAmps', 'drainVolts', 'avalanche'],
	potentiometer: ['ohms', 'wiper'],
	encoder: []
};

/**
 * The typical figures of each kind of actuator (D196): what a part that
 * gives none of a figure its run cannot go without is run with, each said in
 * the report as assumed with the field that gives the part's own. They are
 * no part's own, and no rating is checked against them. A typical small DC
 * gear motor of 6 V, whose winding's time constant, its inductance over its
 * resistance, is 0.5 ms, round figures read from no data sheet, its mass
 * taken from Pololu's micro metal gearmotor (product #1101, 9.5 g); a typical
 * step driver and its NEMA 17 motor, the motor's holding torque of 0.4 N m,
 * rotor of 54 g cm^2, detent of 0.022 N m, and mass of 280 g taken from
 * MotionKing's catalogue MK1301 Rev. 05 (p. 9, its 17HS4401), and its
 * coils' 1.7 A rated, 1.5 ohms, and 2.8 mH from MotionKing's MK1106 Rev. 04
 * (p. 9, the same motor), its driver set to hold that rated current in each
 * coil (D238); a typical micro servo, its stall torque of
 * 1.8 kgf cm (0.1765 N m), its 0.1 s for 60 degrees at 4.8 V, and its 9 g
 * taken from Tower Pro's SG90 page, its motor's currents at 4.8 V, 650 mA
 * held, 80 mA turning with nothing on it, and 5 mA at rest, those of a 9 g
 * micro servo of the same speed, Makeblock's MB95026 (its specification,
 * 4.1 to 4.5), since Tower Pro gives none (D236), its travel and rotor
 * round figures, and its pulse the widths most firmware sends for 0 and 180
 * degrees; a typical small
 * logic-level MOSFET, its gate's threshold and its on-resistance round
 * figures, its body diode's 0.7 V at 1 A and its drain's breakdown at 30 V the
 * AO3400A's (Alpha and Omega Semiconductor, AO3400A Rev. 3.1, July 2023,
 * p. 2: VSD 0.7 V typical at IS = 1 A, and BVDSS 30 V at least, D211); and a
 * typical bridge's switches, the
 * mean of the high-side and low-side switches of Texas Instruments'
 * SLVSAR1E (section 6.5, 200 and 160 milliohms at 5 V), and its diodes'
 * drop while a coasting motor's current goes on through them, the body
 * diode's 0.8 V at 1 A of Texas Instruments' SLVSCY9B (section 6.5, p. 5),
 * at which their curve is drawn (D206).
 */
export const BASEHALF_BOARD_MOTOR = { volts: 6, rpm: 200, stall: 1, noLoad: 0.1, seconds: 0.05, winding: 0.0005, mass: 9.5 } as const;
export const BASEHALF_BOARD_BRIDGE = { ohms: 0.18, diodeVolts: 0.8, diodeAmps: 1 } as const;
export const BASEHALF_BOARD_STEPPER = { steps: 200, rated: 1.7, ohms: 1.5, henries: 0.0028, torque: 0.4, inertia: 54, detent: 0.022, mass: 280 } as const;
export const BASEHALF_BOARD_SERVO = { pulse: [544, 2400] as readonly [number, number], angle: 180, speed: 0.1, volts: 4.8, stall: 0.65, noLoad: 0.08, idle: 0.005, torque: 0.1765, inertia: 3000, mass: 9, deadBand: 10 } as const;
/** The key of the voltage a servo's turning makes against its motor's drive, among the values the solve of the currents takes (D236). */
export const BASEHALF_BOARD_SERVO_TURNING = '#turning';
/** The key of the power a stepper's driver takes from its supply, among the values the solve of the currents takes (D238). */
export const BASEHALF_BOARD_STEPPER_WATTS = '#watts';
/** A servo pushes with its stall torque from this far from where it is told, in degrees (docs/specs/world-physics.md, "A servo"). */
export const BASEHALF_BOARD_SERVO_BAND = 5;
export const BASEHALF_BOARD_MOSFET = { volts: 2.5, ohms: 0.05, diodeVolts: 0.7, diodeAmps: 1, drainVolts: 30 } as const;
export const BASEHALF_BOARD_POTENTIOMETER_WIPER = 0.5;

/** The microsteps a step driver takes. */
export const BASEHALF_BOARD_MICROSTEPS: readonly number[] = [1, 2, 4, 8, 16, 32, 64, 128, 256];

/**
 * The two halves of a potentiometer of `ohms` whose wiper stands at `wiper`,
 * from 0 at pad 1 to 1 at pad 3: from pad 1 to the wiper, and from the wiper
 * to pad 3. At an end, the half of no length is as a resistor of 0 ohms.
 */
export function baseHalfBoardPotentiometerHalves(ohms: number, wiper: number): readonly [number, number] {
	return [Math.max(BASEHALF_BOARD_ZERO_OHMS, wiper * ohms), Math.max(BASEHALF_BOARD_ZERO_OHMS, (1 - wiper) * ohms)];
}

/** The shortest and the longest high pulse a servo takes as a command, in microseconds: one beyond them is none. */
export const BASEHALF_BOARD_SERVO_PULSE_LEAST = 300;
export const BASEHALF_BOARD_SERVO_PULSE_MOST = 3000;
/**
 * A servo's dead band in degrees of its travel (docs/specs/world-running.md,
 * "A servo", D214): its data sheet's dead band width, `deadBand`
 * microseconds of its pulse, the SG90's 10 unless given (Tower Pro's SG90
 * data sheet, p. 1), as a share of the widths at the two ends of its travel.
 * It drives its motor only while it stands farther than that from where its
 * command sends it, as its own loop does: so a servo held still does not
 * dither with the jitter of a chip's pulses, stops within its band of its
 * command, and follows a slow ramp of commands at each pulse.
 */
export function baseHalfBoardServoBand(model: Extract<BaseHalfBoardModel, { is: 'servo' }>): number {
	const pulse = model.pulse ?? BASEHALF_BOARD_SERVO.pulse;
	return (model.deadBand ?? BASEHALF_BOARD_SERVO.deadBand) / (pulse[1] - pulse[0]) * (model.angle ?? BASEHALF_BOARD_SERVO.angle);
}

/** A motor turns, for a report, while it is faster than this share of its own speed. */
const TURNING = 0.01;
/** The most entries a list of a run's report has, as basehalfBoardRun.ts holds them. */
const LIST_MOST = 200;
/**
 * A stall that stops for less than this, in seconds, and starts again is one
 * stall: a motor that a wave drives against an end pushes in each pulse of
 * the wave, and rests between them.
 */
const STALL_JOIN = 0.01;

/** A DC motor's figures with the defaults, and what follows from them. */
export interface IBaseHalfBoardMotorFigures {
	readonly volts: number;
	readonly rpm: number;
	readonly stall: number;
	readonly noLoad: number;
	readonly seconds: number;
	/** Its winding: its rated volts over its stall current. */
	readonly ohms: number;
	/** The volts its turning makes for each turn a second: its rated volts, less what its no-load current drops in its winding, over its speed. */
	readonly perTurn: number;
	/** The inductance of its winding, in henries: its model's, or what gives its winding the time constant of the defaults (D187). */
	readonly henries: number;
	/**
	 * Its torque for an ampere at its shaft, in N·m (docs/specs/world-physics.md,
	 * "A DC motor"): its stall torque over its stall current less its no-load
	 * current where the model gives `torque`, and otherwise the volts its
	 * turning makes for a radian a second.
	 */
	readonly torqueConstant: number;
	/** The friction of its shaft, in N·m: what its no-load current holds against. */
	readonly friction: number;
	/** Its rotor's inertia at its shaft, in kg·m^2: what gives it its time constant with nothing on its shaft. */
	readonly rotor: number;
	/** The most torque its gearbox takes, in N·m, where the model gives it. */
	readonly rated?: number;
}

export function baseHalfBoardMotorFigures(model: Extract<BaseHalfBoardModel, { is: 'motor' }>): IBaseHalfBoardMotorFigures {
	const volts = model.volts ?? BASEHALF_BOARD_MOTOR.volts, rpm = model.rpm ?? BASEHALF_BOARD_MOTOR.rpm;
	const stall = model.stall ?? BASEHALF_BOARD_MOTOR.stall, noLoad = model.noLoad ?? BASEHALF_BOARD_MOTOR.noLoad;
	const ohms = volts / stall;
	const perTurn = (volts - noLoad * ohms) / (rpm / 60);
	const seconds = model.seconds ?? BASEHALF_BOARD_MOTOR.seconds;
	// The volts its turning makes for a radian a second; its torque for an ampere is that where its data sheet gives no stall torque.
	const perRadian = perTurn / (2 * Math.PI);
	const torqueConstant = model.torque !== undefined ? model.torque / (stall - noLoad) : perRadian;
	return {
		volts, rpm, stall, noLoad, seconds, ohms, perTurn, henries: model.henries ?? ohms * BASEHALF_BOARD_MOTOR.winding,
		torqueConstant, friction: torqueConstant * noLoad, rotor: seconds * torqueConstant * perRadian / ohms,
		...model.rated !== undefined ? { rated: model.rated } : {}
	};
}

/** A stepper's figures (docs/specs/world-physics.md, "A stepper"), each its own or the typical stepper's, said as assumed (D196). */
export interface IBaseHalfBoardStepperFigures {
	/** Its holding torque in N·m with both coils at their rated current, as its data sheet gives it, and that current in amperes. */
	readonly torque: number;
	readonly rated: number;
	/** The current its driver holds each coil at, its peak in a turn of its phase, in amperes: its rated current unless given (D238). */
	readonly limit: number;
	/** Each coil's resistance in ohms and inductance in henries. */
	readonly ohms: number;
	readonly henries: number;
	/**
	 * Its torque for an ampere of its coils' current, in N·m, which is also
	 * the voltage its turning makes in each coil for a radian a second: its
	 * holding torque over its rated current in both coils, whose torques
	 * add at right angles, √2 times one's.
	 */
	readonly torqueConstant: number;
	/** Its rotor in kg·m^2, its full steps a turn, and its detent torque in N·m, which holds its shaft while its coils carry nothing. */
	readonly rotor: number;
	readonly steps: number;
	readonly detent: number;
}

/** A stepper's figures under physics, each its own or the typical stepper's, said as assumed (D196, D238). */
export function baseHalfBoardStepperFigures(model: Extract<BaseHalfBoardModel, { is: 'stepper' }>): IBaseHalfBoardStepperFigures {
	const torque = model.torque ?? BASEHALF_BOARD_STEPPER.torque, rated = model.rated ?? BASEHALF_BOARD_STEPPER.rated;
	return {
		torque, rated, limit: model.limit ?? rated, ohms: model.ohms ?? BASEHALF_BOARD_STEPPER.ohms, henries: model.henries ?? BASEHALF_BOARD_STEPPER.henries,
		torqueConstant: torque / (Math.SQRT2 * rated), rotor: (model.inertia ?? BASEHALF_BOARD_STEPPER.inertia) * 1e-7,
		steps: model.steps ?? BASEHALF_BOARD_STEPPER.steps, detent: model.detent ?? BASEHALF_BOARD_STEPPER.detent
	};
}

/**
 * The current a stepper's driver holds in its coils, the peak of each in a
 * turn of its phase, turning at `speed` radians a second from a supply of
 * `volts` (D238): its limit, or less where the supply cannot push it. Each
 * coil's current goes as a sine of its phase, `steps / 4` turns of it for a
 * turn of the shaft, through its resistance and its inductance at that rate
 * and against what its turning makes, in phase with the current where the
 * torque is most: the most the supply can push is the current at which the
 * voltage across the coil, the current's drop and what its turning makes in
 * line and its inductance's at right angles, is the supply's. Where its
 * turning makes all of the supply, the supply pushes none. Its limit where
 * the supply is not known.
 */
export function baseHalfBoardStepperCurrent(figures: IBaseHalfBoardStepperFigures, speed: number, volts: number | undefined): number {
	if (volts === undefined) {
		return figures.limit;
	}
	const turning = figures.torqueConstant * Math.abs(speed), reactance = figures.steps / 4 * Math.abs(speed) * figures.henries;
	// (R I + E)^2 + (X I)^2 = V^2 for I.
	const a = figures.ohms * figures.ohms + reactance * reactance, b = 2 * figures.ohms * turning, c = turning * turning - Math.max(0, volts) * Math.max(0, volts);
	if (c >= 0) {
		return 0;
	}
	return Math.min(figures.limit, (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a));
}

/** A servo's figures (docs/specs/world-running.md, "A servo"), each its own or a typical micro servo's (D196). */
export interface IBaseHalfBoardServoFigures {
	/** Its stall torque in N·m and its speed at no load in degrees a second, both at `volts`. */
	readonly torque: number;
	readonly rate: number;
	/** Its rotor through its gears in kg·m^2, and its travel in degrees. */
	readonly rotor: number;
	readonly travel: number;
	/** The voltage its data sheet gives its figures at, and its motor's currents there: held, turning with nothing on it, and its electronics' at rest. */
	readonly volts: number;
	readonly stall: number;
	readonly noLoad: number;
	readonly idle: number;
	/** Its motor seen at its output shaft (D236): its winding's resistance, the volts its turning makes for a radian a second, its torque for an ampere, and its gears' friction. */
	readonly ohms: number;
	readonly perRadian: number;
	readonly torqueConstant: number;
	readonly friction: number;
}

/**
 * A servo's figures (docs/specs/world-running.md, "A servo"): a DC motor
 * behind its gears and its own bridge (D236), seen at its output shaft. Its
 * winding is its `volts` over its `stall` current; its turning makes what
 * is left of its `volts` at its speed at no load, beside its `noLoad`
 * current's drop in its winding; its torque for an ampere is its stall
 * torque over the current above `noLoad` at stall, which takes its gears'
 * losses in, and its gears' friction is what `noLoad` turns into torque.
 */
export function baseHalfBoardServoFigures(model: Extract<BaseHalfBoardModel, { is: 'servo' }>): IBaseHalfBoardServoFigures {
	const torque = model.torque ?? BASEHALF_BOARD_SERVO.torque, rate = 60 / (model.speed ?? BASEHALF_BOARD_SERVO.speed);
	const volts = model.volts ?? BASEHALF_BOARD_SERVO.volts, stall = model.stall ?? BASEHALF_BOARD_SERVO.stall, noLoad = model.noLoad ?? BASEHALF_BOARD_SERVO.noLoad;
	const ohms = volts / stall;
	const perRadian = (volts - noLoad * ohms) / (rate * Math.PI / 180);
	const torqueConstant = torque / (stall - noLoad);
	return {
		torque, rate, rotor: (model.inertia ?? BASEHALF_BOARD_SERVO.inertia) * 1e-7, travel: model.angle ?? BASEHALF_BOARD_SERVO.angle,
		volts, stall, noLoad, idle: model.idle ?? BASEHALF_BOARD_SERVO.idle, ohms, perRadian, torqueConstant, friction: torqueConstant * noLoad
	};
}

/**
 * How hard a servo's own loop drives its motor (docs/specs/world-physics.md,
 * "A servo", D236): nothing within its dead band of where it is told, and
 * beyond it in proportion to how far beyond, all of its supply from
 * {@link BASEHALF_BOARD_SERVO_BAND} degrees beyond; from -1 to 1.
 */
export function baseHalfBoardServoDrive(off: number, band: number): number {
	const beyond = Math.sign(off) * Math.max(0, Math.abs(off) - band);
	return Math.max(-1, Math.min(1, beyond / BASEHALF_BOARD_SERVO_BAND));
}

/**
 * How a DC motor turns for a time, in seconds (docs/specs/world-running.md,
 * "A DC motor"): from its speed, in turns a second, and the voltage across
 * it, which is taken to hold for that time, or nothing for a motor that
 * carries no current. The current above its no-load current speeds it up by
 * its time constant, and below it slows it down: on a voltage *v* it comes
 * to (*v* less its no-load current times its winding) over what its turning
 * makes for a turn a second; carrying nothing it slows by its no-load
 * current alone, and stops. A voltage below what its no-load current asks
 * does not start it. `held` is a way it cannot turn, the way of a joint's end
 * that does not slip: it stands there while it is driven that way, and
 * `pushing` says that it is.
 */
export function followBaseHalfBoardMotor(figures: IBaseHalfBoardMotorFigures, speed: number, across: number | undefined, time: number, held: -1 | 0 | 1 = 0): { readonly speed: number; readonly turns: number; readonly pushing: boolean } {
	const { perTurn, seconds: tau } = figures;
	const friction = figures.noLoad * figures.ohms;
	let turns = 0, turning = speed, left = time;
	for (let piece = 0; piece < 3 && left > 0; piece++) {
		if (across === undefined) {
			// Carrying nothing, its friction alone slows it, at the same rate until it stands.
			const slowing = friction / (perTurn * tau);
			if (turning === 0) {
				break;
			}
			const way = Math.sign(turning);
			const stops = slowing > 0 ? Math.abs(turning) / slowing : Infinity;
			if (stops >= left) {
				const after = turning - way * slowing * left;
				turns += (turning + after) / 2 * left;
				turning = after;
			} else {
				turns += turning / 2 * stops;
				turning = 0;
			}
			break;
		}
		const way = turning > 0 ? 1 : turning < 0 ? -1 : Math.abs(across) > friction ? Math.sign(across) : 0;
		if (way === 0 || (held !== 0 && turning === 0 && way === held)) {
			// It stands: what drives it is less than its friction, or it pushes against an end that holds it.
			return { speed: 0, turns, pushing: way !== 0 };
		}
		const toward = (across - way * friction) / perTurn;
		// It comes to rest on the other side of 0 only by passing 0, where its friction turns round.
		const crosses = toward !== 0 && Math.sign(toward) !== way;
		const at = crosses ? tau * Math.log((turning - toward) / -toward) : Infinity;
		const span = Math.min(at, left);
		const decay = Math.exp(-span / tau);
		turns += toward * span + (turning - toward) * tau * (1 - decay);
		turning = span === at ? 0 : toward + (turning - toward) * decay;
		left -= span;
	}
	if (held !== 0 && Math.sign(turns) === held) {
		return { speed: 0, turns: 0, pushing: true };
	}
	return { speed: turning, turns, pushing: false };
}

/**
 * What the two outputs of a bridge do (docs/specs/world-running.md, "A motor
 * driver"): open while it is not enabled or has no power, and by its inputs,
 * by its table: as the DRV8833's, both low coast and both high brake; by
 * halves (D235), as the L298's and the L293's, each output follows its own
 * input, so both low brake too.
 */
export function baseHalfBoardBridgeOutputs(in1: boolean, in2: boolean, enabled: boolean, halves = false): readonly [BaseHalfBoardPinState, BaseHalfBoardPinState] {
	if (!enabled) {
		return ['input', 'input'];
	}
	if (halves) {
		return [in1 ? 'high' : 'low', in2 ? 'high' : 'low'];
	}
	if (!in1 && !in2) {
		return ['input', 'input'];
	}
	return in1 && in2 ? ['low', 'low'] : in1 ? ['high', 'low'] : ['low', 'high'];
}

/**
 * The microsteps of a full step by the levels of a step driver's pins
 * MS1, MS2, and MS3, by the table of the A4988: low, low, low a full step;
 * high, low, low a half; low, high, low a quarter; high, high, low an
 * eighth; high, high, high a sixteenth, and so are the three others.
 */
export function baseHalfBoardMicrostepsOf(ms1: boolean, ms2: boolean, ms3: boolean): number {
	if (!ms3) {
		return (ms1 ? 2 : 1) * (ms2 ? 4 : 1);
	}
	return 16;
}

/** Where a servo goes for a pulse of a width in microseconds (docs/specs/world-running.md, "A servo"), in degrees of its travel: nothing for a pulse that is no command. */
export function baseHalfBoardServoAngle(pulse: readonly [number, number], angle: number, width: number): number | undefined {
	if (width < BASEHALF_BOARD_SERVO_PULSE_LEAST || width > BASEHALF_BOARD_SERVO_PULSE_MOST) {
		return undefined;
	}
	return Math.min(1, Math.max(0, (width - pulse[0]) / (pulse[1] - pulse[0]))) * angle;
}

/** Which contacts of an encoder are closed after so many cycles (docs/specs/world-running.md, "Senses"): `A` closes first, then `B`, each a quarter of a cycle apart. */
export function baseHalfBoardEncoderContacts(cycles: number): readonly [boolean, boolean] {
	const quarter = ((Math.floor(cycles * 4 + 1e-9) % 4) + 4) % 4;
	return [quarter === 1 || quarter === 2, quarter === 2 || quarter === 3];
}

/**
 * The world a board runs in, as the board's run hears it
 * (docs/specs/world-physics.md, "The run"): it hears each step of a stepper,
 * by how far its told place moves in turns, and each command of a servo, the
 * angle of its travel it is told to go to, each at its time in seconds. What
 * the actuators do comes back from the world's physics at each of its steps
 * (`BaseHalfBoardActuators.setMotion`), and a motor gives the world the
 * charge its winding carried (`charge`).
 */
export interface IBaseHalfBoardRunWorld {
	step(part: string, by: number, at: number): void;
	command(part: string, angle: number, at: number): void;
}

/** What an actuator does in a world, as its physics has it at a step: how far it turned from the start in turns, its speed in turns a second, and whether it is driven and stands, held. */
export interface IBaseHalfBoardActuatorMotion {
	readonly turns: number;
	/** In turns a second. */
	readonly speed: number;
	readonly held: boolean;
	/** A servo's: how hard its loop drives its motor, from -1 to 1 (D236). */
	readonly drive?: number;
	/** A stepper's: the torque its coils give its rotor, in N·m (D238). */
	readonly torque?: number;
	/** Since when it stands while it is driven, where it is held (D195). */
	readonly since?: number;
}

/** What an actuator does at a moment of a run, for a world and for a view. */
export interface IBaseHalfBoardActuatorNow {
	readonly is: 'motor' | 'stepper' | 'servo';
	/** How far it has turned from the start, forward less back, in turns. */
	readonly turns: number;
	/** A motor's speed, in turns a second; a servo's angle, in degrees. */
	readonly speed?: number;
	readonly angle?: number;
	/** A stepper's steps, forward and back, by which the moments of its steps are told. */
	readonly steps?: number;
	/** Whether it stands against an end while it is driven toward it, and since when: pushes less than 10 ms apart, as a wave's pulses, are one stall. */
	readonly held: boolean;
	readonly heldSince?: number;
}

/**
 * What a run's report says of an actuator (docs/specs/world-running.md, "In
 * a board's report"), with `steady`, the last stretch it moved at a steady
 * speed, its mean current and its supplies' then (D187).
 */
export type IBaseHalfBoardRunActuator =
	| { readonly is: 'motor'; readonly turns: number; readonly rpm: number; readonly most?: { readonly rpm: number; readonly at: number }; readonly turning: readonly (readonly [number, number])[]; readonly stalls?: readonly (readonly [number, number])[]; readonly note?: string; readonly steady?: IBaseHalfBoardRunSteady }
	| { readonly is: 'stepper'; readonly microsteps: number; readonly steps: { readonly forward: number; readonly back: number }; readonly turns: number; readonly fastest?: { readonly hertz: number; readonly at: number }; readonly ignored: number; readonly lost?: number; readonly steady?: IBaseHalfBoardRunSteady }
	| { readonly is: 'servo'; readonly angle: number; readonly pulses: number; readonly width?: number; readonly stalls?: readonly (readonly [number, number])[]; readonly steady?: IBaseHalfBoardRunSteady };

/** Spans of time a thing was so, the last perhaps open, at most as many as a list of a report holds. */
class Spans {
	readonly spans: [number, number | undefined][] = [];

	/** `join`: a span that begins less than this after the last one ended goes on with it. */
	constructor(private readonly join = 0) { }

	set(on: boolean, at: number): void {
		const last = this.spans[this.spans.length - 1];
		const open = last !== undefined && last[1] === undefined;
		if (on && !open) {
			if (last !== undefined && at - last[1]! < this.join) {
				last[1] = undefined;
			} else if (this.spans.length < LIST_MOST) {
				this.spans.push([at, undefined]);
			}
		} else if (!on && open) {
			last[1] = at;
		}
	}

	/** Where the span that is open now began. */
	get since(): number | undefined {
		const last = this.spans[this.spans.length - 1];
		return last !== undefined && last[1] === undefined ? last[0] : undefined;
	}

	end(at: number): (readonly [number, number])[] {
		return this.spans.map(([from, to]) => [seconds(from), seconds(to ?? at)] as const);
	}
}

function seconds(value: number): number {
	return Math.round(value * 1e6) / 1e6;
}

interface IMotor {
	readonly part: IBaseHalfBoardCircuitPart;
	readonly figures: IBaseHalfBoardMotorFigures;
	speed: number;
	turns: number;
	/** In a world: what its winding carried since the world last took it, in ampere-seconds (D193). */
	charge: number;
	held: -1 | 0 | 1;
	pushing: boolean;
	pushingSince: number | undefined;
	most: { rpm: number; at: number } | undefined;
	readonly turning: Spans;
	readonly stalls: Spans;
}

interface IStepper {
	readonly part: IBaseHalfBoardCircuitPart;
	readonly steps: number;
	readonly microsteps: number | undefined;
	/** The level of STEP when it was last read, by which a rising edge is told. */
	high: boolean;
	last: number;
	turns: number;
	forward: number;
	back: number;
	ignored: number;
	lost: number;
	/** What its MS pins set when they were last read, for a driver that never stepped (D211). */
	set?: number;
	/** The microsteps of the last step, and the shortest time between two steps with when it was. */
	stepping: number;
	previous: number | undefined;
	shortest: { seconds: number; at: number } | undefined;
	/**
	 * Its coils (D238): its figures, its supply's voltage from its last
	 * following, its speed in radians a second and the torque its coils give
	 * its rotor in N·m, by which its driver draws from its supply.
	 */
	readonly figures: IBaseHalfBoardStepperFigures;
	volts: number | undefined;
	speed: number;
	torque: number;
	/** A board's stepper alone: the time between its last two steps, by which it turns while it steps. */
	interval: number | undefined;
}

interface IServo {
	readonly part: IBaseHalfBoardCircuitPart;
	readonly pulse: readonly [number, number];
	readonly travel: number;
	/** Its dead band, in degrees of its travel: it drives only while it stands farther than this from where it is told (D214). */
	readonly band: number;
	readonly figures: IBaseHalfBoardServoFigures;
	/** The voltage of its supply as it was last followed, where the currents are worked out (D236). */
	volts: number | undefined;
	/** How hard its loop drives its motor, from -1 to 1, and how fast its output turns, in radians a second (D236). */
	drive: number;
	speed: number;
	angle: number;
	target: number | undefined;
	turns: number;
	high: boolean;
	rose: number | undefined;
	pulses: number;
	width: number | undefined;
	held: -1 | 0 | 1;
	pushing: boolean;
	pushingSince: number | undefined;
	readonly stalls: Spans;
	/** The last moment it was followed to: a servo is followed apart from the motors, at each command too. */
	followed: number;
}

/** What a finding of an actuator or of heat says, with its time in seconds. */
type Found = (kind: 'no power' | 'too hot', where: string, at: number, message: string, pins: readonly string[]) => void;

/**
 * The actuators of a board while it runs: what their inputs read, how far
 * each has moved, and what the currents take of them. The run tells it the
 * levels after each change of the circuit, and the voltage across each
 * motor where it follows time.
 */
export class BaseHalfBoardActuators {

	private readonly motors: IMotor[] = [];
	private readonly steppers: IStepper[] = [];
	private readonly servos: IServo[] = [];
	private readonly bridges: IBaseHalfBoardCircuitPart[] = [];
	/** Where each potentiometer's wiper stands, by its part. */
	private readonly wipers = new Map<string, number>();
	/** What each output of an analog sensor reads, in its unit, by the part and the output, as `U3.OUT` (D195). */
	private readonly sensed = new Map<string, number>();
	/** The actuators by their parts' names, in the order of the file. */
	readonly names: readonly string[];
	/** Whether a part of the board follows time: a motor, a stepper, a servo, or a body. */
	readonly follows: boolean;
	/** The bodies of the board with their heaters, thermistors, and fans (docs/specs/world-running.md, "Heat"); nothing for a board without them. */
	readonly heat: BaseHalfBoardHeat | undefined;
	/** The last moment the motors and the servos were followed to. */
	private followed = 0;

	constructor(
		circuit: IBaseHalfBoardCircuit,
		private readonly world: IBaseHalfBoardRunWorld | undefined,
		/** Whether the currents of the board are worked out: a motor turns only by the voltage they put across it. */
		private readonly worked: boolean,
		private readonly found: Found,
		/** The temperature of the air around the board at a moment, in degrees Celsius, which its bodies lose their heat to (D210). */
		air: (at: number) => number = () => BASEHALF_BOARD_AMBIENT
	) {
		for (const part of circuit.parts) {
			const model = part.model;
			if (model.is === 'motor') {
				this.motors.push({ part, figures: baseHalfBoardMotorFigures(model), speed: 0, turns: 0, charge: 0, held: 0, pushing: false, pushingSince: undefined, most: undefined, turning: new Spans(), stalls: new Spans(STALL_JOIN) });
			} else if (model.is === 'stepper') {
				this.steppers.push({ part, steps: model.steps ?? BASEHALF_BOARD_STEPPER.steps, microsteps: model.microsteps, high: false, last: 0, turns: 0, forward: 0, back: 0, ignored: 0, lost: 0, stepping: model.microsteps ?? 1, previous: undefined, shortest: undefined, figures: baseHalfBoardStepperFigures(model), volts: undefined, speed: 0, torque: 0, interval: undefined });
			} else if (model.is === 'servo') {
				const travel = model.angle ?? BASEHALF_BOARD_SERVO.angle;
				this.servos.push({ part, pulse: model.pulse ?? BASEHALF_BOARD_SERVO.pulse, travel, band: baseHalfBoardServoBand(model), figures: baseHalfBoardServoFigures(model), volts: undefined, drive: 0, speed: 0, angle: travel / 2, target: undefined, turns: 0, high: false, rose: undefined, pulses: 0, width: undefined, held: 0, pushing: false, pushingSince: undefined, stalls: new Spans(STALL_JOIN), followed: 0 });
			} else if (model.is === 'bridge') {
				this.bridges.push(part);
			} else if (model.is === 'potentiometer') {
				this.wipers.set(part.name, model.wiper ?? BASEHALF_BOARD_POTENTIOMETER_WIPER);
			} else if (model.is === 'sensor') {
				// What it reads while no sense sets it (D195).
				for (const output of model.outputs) {
					this.sensed.set(`${part.name}.${output}`, model.reads);
				}
			}
		}
		this.names = circuit.parts.filter(part => part.model.is === 'motor' || part.model.is === 'stepper' || part.model.is === 'servo').map(part => part.name);
		const heat = new BaseHalfBoardHeat(circuit, air, found);
		this.heat = heat.any ? heat : undefined;
		// A stepper is followed for its supply's voltage, through which its driver pushes its coils' current, and alone, for when it
		// stands (D238).
		this.follows = this.motors.length > 0 || this.servos.length > 0 || this.steppers.length > 0 || this.heat !== undefined;
	}

	/** Whether the board has a part that the run of the circuit reads or follows: what has none needs nothing of this. */
	get any(): boolean {
		return this.names.length > 0 || this.bridges.length > 0 || this.wipers.size > 0 || this.sensed.size > 0 || this.heat !== undefined;
	}

	/** The nets the inputs of the steppers and the servos are on, by which a run tells a net that only they read. */
	get readers(): ReadonlyMap<string, readonly string[]> {
		const on = new Map<string, string[]>();
		const add = (part: IBaseHalfBoardCircuitPart, pins: readonly string[]) => {
			for (const pin of pins) {
				const node = part.nodes.get(pin);
				if (node !== undefined) {
					on.set(node, [...on.get(node) ?? [], `${part.name}.${pin}`]);
				}
			}
		};
		for (const stepper of this.steppers) {
			// Its enable changes what it draws, and is not among them.
			add(stepper.part, ['STEP', 'DIR', 'MS1', 'MS2', 'MS3']);
		}
		for (const servo of this.servos) {
			add(servo.part, ['SIG']);
		}
		return on;
	}

	/**
	 * What the outputs of the bridges do with the levels as they are, into
	 * `others` by the bridge's name. Answers whether an output changed what
	 * it does.
	 */
	drive(level: (part: IBaseHalfBoardCircuitPart, pin: string) => BaseHalfBoardLevel, others: Map<string, Map<string, BaseHalfBoardPinState>>, at?: number): boolean {
		let changed = false;
		for (const bridge of this.bridges) {
			const high = (pin: string) => level(bridge, pin) === 'high';
			// Its power: its VM over its GND, and its logic's supply where its part names one (D235).
			const powered = high('VM') && level(bridge, 'GND') === 'low' && (!bridge.nodes.has('VCC') || high('VCC'));
			// Each of its bridges, one or two, by its own inputs (D195), and by its table (D235).
			const channels = bridge.model.is === 'bridge' ? baseHalfBoardBridgeChannels(bridge.model) : [];
			const halves = bridge.model.is === 'bridge' && bridge.model.table === 'halves';
			// Told to drive while it has no power, it drives nothing: the finding `no power` at its supply pin, once (D187). By halves
			// it is told to drive while it is enabled, whatever its inputs.
			if (!powered && at !== undefined && (halves || channels.some(channel => high(channel.in1) || high(channel.in2))) && (!bridge.nodes.has('EN') || high('EN'))) {
				const [pin, wanted] = !high('VM') ? ['VM', 'high'] : level(bridge, 'GND') !== 'low' ? ['GND', 'low'] : ['VCC', 'high'];
				const where = `${bridge.name}.${pin}`;
				this.found('no power', where, at, `${where} does not reach a ${wanted} level, so the motor driver "${bridge.name}" has no power and drives nothing, while its inputs tell it to drive.`, [where]);
			}
			const enabled = powered && (!bridge.nodes.has('EN') || high('EN'));
			const does = others.get(bridge.name) ?? new Map<string, BaseHalfBoardPinState>();
			for (const channel of channels) {
				const [out1, out2] = baseHalfBoardBridgeOutputs(high(channel.in1), high(channel.in2), enabled, halves);
				if (does.get(channel.out1) !== out1 || does.get(channel.out2) !== out2) {
					does.set(channel.out1, out1);
					does.set(channel.out2, out2);
					others.set(bridge.name, does);
					changed = true;
				}
			}
		}
		return changed;
	}

	/**
	 * What the inputs of the steppers and the servos read at a moment, after
	 * a change of the circuit: a stepper steps at each rising edge of `STEP`,
	 * and a servo takes a command at each fall of `SIG`. Answers whether what
	 * the currents take of them changed: a servo that begins to move, and a
	 * board's stepper alone whose steps go at another speed (D238).
	 */
	read(level: (part: IBaseHalfBoardCircuitPart, pin: string) => BaseHalfBoardLevel, at: number): boolean {
		let changed = false;
		for (const stepper of this.steppers) {
			// What its MS pins set now, which its report says where it never steps (D211).
			if (stepper.microsteps === undefined) {
				const ms = (pin: string) => stepper.part.nodes.has(pin) && level(stepper.part, pin) === 'high';
				stepper.set = baseHalfBoardMicrostepsOf(ms('MS1'), ms('MS2'), ms('MS3'));
			}
			const high = level(stepper.part, 'STEP') === 'high';
			if (high === stepper.high) {
				continue;
			}
			stepper.high = high;
			if (high) {
				const watts = this.stepperWatts(stepper);
				this.step(stepper, level, at);
				changed = changed || this.stepperWatts(stepper) !== watts;
			}
		}
		for (const servo of this.servos) {
			const high = level(servo.part, 'SIG') === 'high';
			if (high === servo.high) {
				continue;
			}
			servo.high = high;
			if (high) {
				servo.rose = at;
				continue;
			}
			if (servo.rose === undefined) {
				continue;
			}
			const width = (at - servo.rose) * 1e6;
			servo.rose = undefined;
			const target = baseHalfBoardServoAngle(servo.pulse, servo.travel, width);
			if (target === undefined) {
				continue;
			}
			if (!this.powered(servo.part, 'VCC', level, at, 'the servo')) {
				continue;
			}
			// What it moved toward the last command is followed before it turns toward the new one.
			this.followServo(servo, at);
			servo.pulses++;
			servo.width = Math.round(width);
			// Every command is taken: its dead band is a band of its error, within which it does not drive (D214).
			const resting = !this.servoDrives(servo);
			servo.target = target;
			this.servoMotion(servo);
			// In a world its own loop pushes it there, which the world's physics follows (D193).
			this.world?.command(servo.part.name, target, at);
			changed = changed || (resting && this.servoDrives(servo));
		}
		return changed;
	}

	/** Whether a part has its supply now: one that has none is the finding `no power` at its supply pin, once. */
	private powered(part: IBaseHalfBoardCircuitPart, supply: 'VM' | 'VCC', level: (part: IBaseHalfBoardCircuitPart, pin: string) => BaseHalfBoardLevel, at: number, what: string): boolean {
		for (const [pin, wanted] of [[supply, 'high'], ['GND', 'low']] as const) {
			if (level(part, pin) !== wanted) {
				const where = `${part.name}.${pin}`;
				this.found('no power', where, at, `${where} does not reach a ${wanted} level, so ${what} "${part.name}" has no power and does not move.`, [where]);
				return false;
			}
		}
		return true;
	}

	private step(stepper: IStepper, level: (part: IBaseHalfBoardCircuitPart, pin: string) => BaseHalfBoardLevel, at: number): void {
		const part = stepper.part;
		// EN enables the driver while it is low, as on the common carriers; a driver whose part names none is always enabled.
		const enabled = !part.nodes.has('EN') || level(part, 'EN') !== 'high';
		if (!enabled || !this.powered(part, 'VM', level, at, 'the stepper')) {
			stepper.ignored++;
			return;
		}
		const high = (pin: string) => part.nodes.has(pin) && level(part, pin) === 'high';
		const microsteps = stepper.microsteps ?? baseHalfBoardMicrostepsOf(high('MS1'), high('MS2'), high('MS3'));
		const forward = high('DIR');
		const by = (forward ? 1 : -1) / (stepper.steps * microsteps);
		// In a world the step moves where its rotor is told to be, and the physics moves the rotor and counts what it loses (D193).
		if (this.world) {
			this.world.step(part.name, by, at);
		} else {
			stepper.turns += by;
		}
		stepper.stepping = microsteps;
		if (forward) {
			stepper.forward++;
		} else {
			stepper.back++;
		}
		if (stepper.previous !== undefined && (!stepper.shortest || at - stepper.previous < stepper.shortest.seconds * (1 - 1e-9))) {
			stepper.shortest = { seconds: at - stepper.previous, at: stepper.previous };
		}
		// A board's stepper alone turns by its steps: at the speed of its last two, by which its coils carry what they do (D238).
		if (!this.world && stepper.previous !== undefined && at > stepper.previous) {
			stepper.interval = at - stepper.previous;
			stepper.speed = 2 * Math.PI * Math.abs(by) / stepper.interval;
		}
		stepper.previous = at;
	}

	/**
	 * Follows the motors, the servos, and the bodies from the last moment
	 * they were followed to `at`, with what the circuit put across each motor
	 * in that time, its voltage, or nothing where it carried no current or
	 * the currents are not known; and the power of each heater in that time,
	 * in watts. A body takes its fans' loss at their speed over that time.
	 * Answers whether what the currents take of them changed.
	 */
	follow(at: number, across: (part: string) => number | undefined, watts: (heater: string) => number | undefined = () => undefined, supplied: (part: IBaseHalfBoardCircuitPart, pin: 'VCC' | 'VM') => number | undefined = () => undefined): boolean {
		let changed = false;
		for (const servo of this.servos) {
			changed = this.followServo(servo, at) || changed;
			// Its supply's voltage from now on, at which it turns until it is next followed (D236).
			servo.volts = this.worked ? supplied(servo.part, 'VCC') : undefined;
		}
		for (const stepper of this.steppers) {
			// Its driver's supply from now on, through which it pushes its coils' current (D238); a board's stepper alone stands once
			// it has not stepped for twice the time between its last two steps.
			stepper.volts = this.worked ? supplied(stepper.part, 'VM') : undefined;
			if (!this.world && stepper.speed !== 0 && stepper.previous !== undefined && stepper.interval !== undefined && at - stepper.previous > 2 * stepper.interval) {
				stepper.speed = 0;
				changed = true;
			}
		}
		const time = at - this.followed;
		if (!(time > 0)) {
			return changed;
		}
		// The circuit was as it is from `from` to `at`: what the motor did in that time began at `from`, but that it met an end, at `at`.
		const from = this.followed;
		this.followed = at;
		// How fast each motor turned in that time, as a share of its speed at its rpm: what a fan adds to the loss of its body.
		const shares = new Map<string, number>();
		for (const motor of this.motors) {
			const before = motor.speed;
			const volts = this.worked ? across(motor.part.name) : undefined;
			if (this.world) {
				// Its speed is its joint's, from the world's physics; what its winding carried is the world's torque (D193).
				const amps = volts !== undefined ? (volts - motor.speed * motor.figures.perTurn) / motor.figures.ohms : 0;
				motor.charge += amps * time;
				shares.set(motor.part.name, Math.abs(motor.speed) / (motor.figures.rpm / 60));
				const rpm = Math.abs(motor.speed) * 60;
				if (!motor.most || rpm > motor.most.rpm) {
					motor.most = { rpm, at };
				}
				motor.turning.set(rpm > motor.figures.rpm * TURNING, at);
				continue;
			}
			if (volts === undefined && motor.speed === 0) {
				// Nothing drives it, and it stands: it pushes against nothing.
				motor.pushing = false;
				motor.pushingSince = undefined;
				motor.stalls.set(false, from);
				continue;
			}
			const went = followBaseHalfBoardMotor(motor.figures, motor.speed, volts, time, motor.held);
			motor.speed = went.speed;
			motor.pushing = went.pushing;
			const since = from;
			// Alone, nothing holds it: it turns as far as its current takes it.
			if (went.turns !== 0) {
				shares.set(motor.part.name, Math.abs(went.turns) / time / (motor.figures.rpm / 60));
				motor.turns += went.turns;
			}
			if (motor.pushing && motor.pushingSince === undefined) {
				motor.pushingSince = since;
			} else if (!motor.pushing) {
				motor.pushingSince = undefined;
			}
			const rpm = Math.abs(motor.speed) * 60;
			if (!motor.most || rpm > motor.most.rpm) {
				motor.most = { rpm, at };
			}
			motor.turning.set(rpm > motor.figures.rpm * TURNING, at);
			motor.stalls.set(motor.pushing, since);
			changed = changed || motor.speed !== before;
		}
		// Each body takes the heat its heaters gave in that time, and the loss of its fans at their speed then.
		if (this.heat) {
			changed = this.heat.follow(from, at, this.worked ? watts : () => undefined, part => shares.get(part) ?? 0) || changed;
		}
		return changed;
	}

	/** Whether a servo drives its motor now: it stands beyond its dead band of where it is told, or pushes against an end (D214). */
	private servoDrives(servo: IServo): boolean {
		return servo.pushing || (servo.target !== undefined && Math.abs(servo.target - servo.angle) > servo.band + 1e-9);
	}

	/** Follows a servo to `at`: it moves toward where its last command sends it at its speed until it stands within its dead band of it, and holds against an end it meets. Answers whether it moved or began or ended to push. */
	private followServo(servo: IServo, at: number): boolean {
		const time = at - servo.followed;
		if (!(time > 0)) {
			return false;
		}
		if (this.world) {
			// In a world the physics moves it, and says where it stands at each of its steps (D193).
			servo.followed = at;
			return false;
		}
		// Its command was the same from `from` to `at`, as a motor's circuit is.
		const from = servo.followed;
		servo.followed = at;
		// It drives until it stands within its dead band of where it is told, on the side it comes from (D214).
		const off = servo.target === undefined ? 0 : servo.target - servo.angle;
		const wanted = Math.abs(off) > servo.band + 1e-9 ? off - Math.sign(off) * servo.band : 0;
		const push = (pushing: boolean, since: number) => {
			const was = servo.pushing;
			servo.pushing = pushing;
			servo.pushingSince = pushing ? servo.pushingSince ?? since : undefined;
			servo.stalls.set(pushing, since);
			return was !== pushing;
		};
		const rate = this.servoRate(servo);
		if (wanted === 0) {
			this.servoMotion(servo);
			return push(false, from);
		}
		if ((servo.held !== 0 && Math.sign(wanted) === servo.held) || !(rate > 0)) {
			this.servoMotion(servo);
			return push(true, from);
		}
		const by = Math.sign(wanted) * Math.min(Math.abs(wanted), rate * time);
		const moved = by;
		servo.angle = Math.abs(moved - wanted) < 1e-9 ? servo.target! - Math.sign(off) * servo.band : servo.angle + moved;
		servo.turns += moved / 360;
		servo.held = 0;
		const held = Math.abs(moved) < Math.abs(by) * (1 - 1e-9);
		if (held) {
			servo.held = by > 0 ? 1 : -1;
		}
		push(held, held ? at : from);
		this.servoMotion(servo);
		return true;
	}

	/** How fast a servo alone on its board turns, in degrees a second: at the speed its supply gives with nothing on it, its figures' at their voltage where the currents are not worked out (D236). */
	private servoRate(servo: IServo): number {
		const figures = servo.figures;
		return servo.volts === undefined ? figures.rate : Math.max(0, (servo.volts - figures.noLoad * figures.ohms) / figures.perRadian) * 180 / Math.PI;
	}

	/**
	 * How a servo alone on its board drives its motor from now on, and how
	 * fast it turns (D236): with all of its supply toward where it is told
	 * while it stands beyond its dead band of it, at its speed, or held
	 * against an end; and not at all within its band.
	 */
	private servoMotion(servo: IServo): void {
		if (this.world) {
			return;
		}
		const off = servo.target === undefined ? 0 : servo.target - servo.angle;
		const way = Math.abs(off) > servo.band + 1e-9 ? Math.sign(off) : 0;
		servo.drive = way;
		servo.speed = way !== 0 && !(servo.held !== 0 && way === servo.held) ? way * this.servoRate(servo) * Math.PI / 180 : 0;
	}

	/**
	 * What the solve of the currents takes of these parts now, by their
	 * names: a motor's voltage of its turning against what drives it, a
	 * potentiometer's wiper, how hard a servo's loop drives its motor and
	 * the voltage its turning makes, and a thermistor's resistance as the
	 * circuit is worked out with it.
	 */
	/**
	 * The power a stepper's driver takes from its supply (D238): its coils'
	 * current, the peak of each, loses its square times their resistance in
	 * the two (each carries half that square on the mean), and its coils do
	 * the work of their torque at its speed, which comes back where its rotor
	 * drives them. The circuit draws it while its driver is enabled and has
	 * power.
	 */
	private stepperWatts(stepper: IStepper): number {
		const current = baseHalfBoardStepperCurrent(stepper.figures, stepper.speed, stepper.volts);
		return Math.max(0, current * current * stepper.figures.ohms + stepper.torque * stepper.speed);
	}

	variables(): ReadonlyMap<string, number> {
		const values = new Map<string, number>();
		for (const motor of this.motors) {
			values.set(motor.part.name, motor.speed * motor.figures.perTurn);
		}
		for (const [part, wiper] of this.wipers) {
			values.set(part, wiper);
		}
		// What each output of a sensor reads, by which the solve gives its voltage (D195).
		for (const [output, reads] of this.sensed) {
			values.set(output, reads);
		}
		// What each stepper's driver takes from its supply (D238): what its coils' current loses in their resistance, and the work
		// its coils do on its rotor.
		for (const stepper of this.steppers) {
			values.set(`${stepper.part.name}${BASEHALF_BOARD_STEPPER_WATTS}`, this.stepperWatts(stepper));
		}
		// How hard each servo's loop drives its motor, and the voltage its turning makes against it (D236).
		for (const servo of this.servos) {
			values.set(servo.part.name, servo.drive);
			values.set(`${servo.part.name}${BASEHALF_BOARD_SERVO_TURNING}`, servo.speed * servo.figures.perRadian);
		}
		// A thermistor's resistance, which follows its body's temperature.
		this.heat?.variables(values);
		return values;
	}

	/** What a motor's winding carried since this was last asked, in ampere-seconds: the world turns it into torque (D193). */
	charge(part: string): number {
		const motor = this.motors.find(each => each.part.name === part);
		if (!motor) {
			return 0;
		}
		const charge = motor.charge;
		motor.charge = 0;
		return charge;
	}

	/**
	 * What an actuator does as the world's physics has it at a moment (D193):
	 * how far it turned and how fast, and whether it is driven against what
	 * holds it. A motor's speed is what its turning puts against its circuit
	 * from then on. Answers whether what the currents take of it changed.
	 */
	setMotion(part: string, motion: IBaseHalfBoardActuatorMotion, at: number): boolean {
		const motor = this.motors.find(each => each.part.name === part);
		if (motor) {
			const changed = motor.speed !== motion.speed;
			motor.speed = motion.speed;
			motor.turns = motion.turns;
			if (motion.held && !motor.pushing) {
				motor.pushingSince = motion.since ?? at;
			} else if (!motion.held) {
				motor.pushingSince = undefined;
			}
			motor.pushing = motion.held;
			motor.stalls.set(motion.held, motion.held ? motion.since ?? at : at);
			return changed;
		}
		const stepper = this.steppers.find(each => each.part.name === part);
		if (stepper) {
			// How fast it turns and the torque its coils give its rotor, by which its driver draws (D238).
			const watts = this.stepperWatts(stepper);
			stepper.turns = motion.turns;
			stepper.speed = motion.speed * 2 * Math.PI;
			stepper.torque = motion.torque ?? 0;
			return this.stepperWatts(stepper) !== watts;
		}
		const servo = this.servos.find(each => each.part.name === part);
		if (servo) {
			const moving = this.servoDrives(servo);
			const drawn = [servo.drive, servo.speed];
			servo.turns = motion.turns;
			// How hard its loop drives its motor and how fast it turns, as the physics has them (D236): what its motor draws follows them.
			servo.drive = motion.drive ?? 0;
			servo.speed = motion.speed * 2 * Math.PI;
			// It stands where the physics has it: within its dead band of where it is told it does not drive (D214).
			servo.angle = servo.travel / 2 + motion.turns * 360;
			if (motion.held && !servo.pushing) {
				servo.pushingSince = motion.since ?? at;
			} else if (!motion.held) {
				servo.pushingSince = undefined;
			}
			servo.pushing = motion.held;
			servo.stalls.set(motion.held, motion.held ? motion.since ?? at : at);
			return this.servoDrives(servo) !== moving || servo.drive !== drawn[0] || (servo.drive !== 0 && servo.speed !== drawn[1]);
		}
		return false;
	}

	/** Full steps a stepper lost in a world, by its load or what holds it, counted in its microsteps as its steps are (D193). */
	lose(part: string, fullSteps: number): void {
		const stepper = this.steppers.find(each => each.part.name === part);
		if (stepper) {
			stepper.lost += fullSteps * stepper.stepping;
		}
	}

	/** Whether a stepper is enabled and has power now, so that its magnets hold its rotor (D193). */
	holds(part: string, level: (part: IBaseHalfBoardCircuitPart, pin: string) => BaseHalfBoardLevel): boolean {
		const stepper = this.steppers.find(each => each.part.name === part);
		if (!stepper) {
			return false;
		}
		const enabled = !stepper.part.nodes.has('EN') || level(stepper.part, 'EN') !== 'high';
		return enabled && level(stepper.part, 'VM') === 'high' && level(stepper.part, 'GND') === 'low';
	}

	/** Where a servo is told to go now, in degrees of its travel, while it has its supply; nothing for one without either. */
	told(part: string, level: (part: IBaseHalfBoardCircuitPart, pin: string) => BaseHalfBoardLevel): number | undefined {
		const servo = this.servos.find(each => each.part.name === part);
		if (!servo || servo.target === undefined) {
			return undefined;
		}
		return level(servo.part, 'VCC') === 'high' && level(servo.part, 'GND') === 'low' ? servo.target : undefined;
	}

	/** Sets where a potentiometer's wiper stands, from 0 to 1. Answers whether it moved. */
	setWiper(part: string, wiper: number): boolean {
		const before = this.wipers.get(part);
		if (before === undefined) {
			return false;
		}
		const value = Math.min(1, Math.max(0, wiper));
		this.wipers.set(part, value);
		return value !== before;
	}

	/** Sets what an output of an analog sensor reads, in its unit, by the part and the output, as `U3.OUT` (D195). Answers whether it changed. */
	setSensed(output: string, reads: number): boolean {
		const before = this.sensed.get(output);
		if (before === undefined || before === reads) {
			return false;
		}
		this.sensed.set(output, reads);
		return true;
	}

	/** What an actuator does now. */
	now(part: string): IBaseHalfBoardActuatorNow | undefined {
		const motor = this.motors.find(each => each.part.name === part);
		if (motor) {
			const since = motor.pushing ? motor.stalls.since ?? motor.pushingSince : undefined;
			return { is: 'motor', turns: motor.turns, speed: motor.speed, held: motor.pushing, ...since !== undefined ? { heldSince: since } : {} };
		}
		const stepper = this.steppers.find(each => each.part.name === part);
		if (stepper) {
			return { is: 'stepper', turns: stepper.turns, steps: stepper.forward + stepper.back, held: false };
		}
		const servo = this.servos.find(each => each.part.name === part);
		const since = servo?.pushing ? servo.stalls.since ?? servo.pushingSince : undefined;
		return servo && { is: 'servo', turns: servo.turns, angle: servo.angle, held: servo.pushing, ...since !== undefined ? { heldSince: since } : {} };
	}

	/** What the report says of each actuator, in the order of the file, at the end of a run. */
	report(at: number): Record<string, IBaseHalfBoardRunActuator> {
		const said: Record<string, IBaseHalfBoardRunActuator> = {};
		const round = (value: number) => Math.round(value * 1e6) / 1e6 + 0;
		for (const name of this.names) {
			const motor = this.motors.find(each => each.part.name === name);
			if (motor) {
				const stalls = motor.stalls.end(at);
				said[name] = {
					is: 'motor', turns: round(motor.turns), rpm: Number((motor.speed * 60).toPrecision(4)) + 0,
					...motor.most && motor.most.rpm > 0 ? { most: { rpm: Number(motor.most.rpm.toPrecision(4)), at: seconds(motor.most.at) } } : {},
					turning: motor.turning.end(at),
					...stalls.length > 0 ? { stalls } : {},
					...!this.worked ? { note: 'The currents of the board are not worked out, so nothing puts a voltage across the motor, and it stood still: the currents need a supply, and every resistor its ohms.' } : {}
				};
				continue;
			}
			const stepper = this.steppers.find(each => each.part.name === name);
			if (stepper) {
				// The microsteps of its last step, or, for a driver that never stepped, what its pins set as the run ended (D211).
				const stepped = stepper.forward + stepper.back > 0;
				said[name] = {
					is: 'stepper', microsteps: stepped ? stepper.stepping : stepper.microsteps ?? stepper.set ?? stepper.stepping, steps: { forward: stepper.forward, back: stepper.back }, turns: round(stepper.turns),
					...stepper.shortest ? { fastest: { hertz: Number((1 / stepper.shortest.seconds).toPrecision(4)), at: seconds(stepper.shortest.at) } } : {},
					ignored: stepper.ignored,
					...this.world ? { lost: stepper.lost } : {}
				};
				continue;
			}
			const servo = this.servos.find(each => each.part.name === name)!;
			const stalls = servo.stalls.end(at);
			said[name] = { is: 'servo', angle: round(servo.angle), pulses: servo.pulses, ...servo.width !== undefined ? { width: servo.width } : {}, ...stalls.length > 0 ? { stalls } : {} };
		}
		return said;
	}
}
