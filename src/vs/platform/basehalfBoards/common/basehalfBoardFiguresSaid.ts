/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BASEHALF_BOARD_MOSFET, BASEHALF_BOARD_MOTOR, BASEHALF_BOARD_SERVO, BASEHALF_BOARD_STEPPER, BASEHALF_BOARD_BRIDGE } from './basehalfBoardActuators.js';
import { BaseHalfBoardPartFigures, IBaseHalfBoardCircuitPart } from './basehalfBoardCircuit.js';
import { BASEHALF_BOARD_DIODE } from './basehalfBoardDiode.js';
import { BASEHALF_BOARD_MOSFET_SWITCHING, BASEHALF_BOARD_PACKAGE_NETWORK_FROM, BASEHALF_BOARD_SUPPLY_HENRIES, BASEHALF_BOARD_REGULATOR_AMPS, BASEHALF_BOARD_REGULATOR_DROPOUT, BASEHALF_BOARD_REGULATOR_ENABLE_VOLTS, BASEHALF_BOARD_REGULATOR_QUIESCENT, BASEHALF_BOARD_SMALL_PART_AMPS, BASEHALF_BOARD_SMALL_PART_OUTPUT_OHMS } from './basehalfBoardRatings.js';

/**
 * What a run says of the figures of a part (docs/specs/board-running.md,
 * "Typical figures", D196): each figure the run could not go without that
 * the part does not give, which it ran with the typical figure of its kind,
 * by the field that gives the part's own; and each rating the part does not
 * give, which nothing holds the part to, by the field that gives it. A figure
 * is listed only where the run uses it: the circuit's where the currents are
 * worked out, and the physics' in a world.
 */
export interface IBaseHalfBoardRunFigures {
	readonly assumed?: Readonly<Record<string, string>>;
	readonly unchecked?: Readonly<Record<string, string>>;
}

function amps(value: number): string {
	return value >= 1 ? `${Number(value.toPrecision(3))} A` : `${Number((value * 1000).toPrecision(3))} mA`;
}

/**
 * The figures of a part that a run assumed and the ratings it did not
 * check, or nothing for a part whose run took only its own. `figures` is what
 * the currents take of the part beside its model, `worked` whether the
 * currents of its board are worked out, and `world` whether it runs in a
 * world, under physics.
 */
export function baseHalfBoardFiguresSaid(part: IBaseHalfBoardCircuitPart, figures: BaseHalfBoardPartFigures | undefined, worked: boolean, world: boolean, run: { readonly avalanches?: boolean; readonly lead?: boolean } = {}): IBaseHalfBoardRunFigures | undefined {
	const avalanches = run.avalanches === true;
	const model = part.model;
	const assumed: Record<string, string> = {};
	const unchecked: Record<string, string> = {};
	const assume = (field: string, given: unknown, text: string, when = true) => {
		if (given === undefined && when) {
			assumed[field] = text;
		}
	};
	const leave = (field: string, given: unknown, text: string, when = true) => {
		if (given === undefined && when) {
			unchecked[field] = text;
		}
	};
	switch (model.is) {
		case 'supply':
			// Its lead, where a capacitor of the board shares its way, and its peaks (D211).
			assume('henries', model.henries, `${BASEHALF_BOARD_SUPPLY_HENRIES * 1e6} \u00b5H of its lead: the least of a lead of 3 to 10 feet that Linear Technology's Application Note 88 draws`, worked && run.lead === true);
			assume('ohms', model.ohms, 'none of its own or of its lead: an ideal source, whose peaks and ringing are at their most, and which rings without end with its lead', worked && run.lead === true);
			leave('pulse', model.pulse, 'the most current of a pulse is not held: give the most current it gives in a pulse, "pulse", with the width it is given for, "pulseSeconds"', worked && run.lead === true);
			break;
		case 'regulator':
			assume('dropout', model.dropout, `${BASEHALF_BOARD_REGULATOR_DROPOUT} V at ${amps(BASEHALF_BOARD_REGULATOR_AMPS)}, in proportion to its current: a typical LDO's`, worked);
			assume('quiescent', model.quiescent, `${amps(BASEHALF_BOARD_REGULATOR_QUIESCENT)} of its own: a typical LDO's`, worked);
			assume('enableVolts', model.enableVolts, `${BASEHALF_BOARD_REGULATOR_ENABLE_VOLTS} V, from which its enable turns it on: a typical LDO's`, worked && model.enable !== undefined);
			leave('amps', model.amps, 'the most current it gives is not held', worked);
			leave('inputVolts', model.inputVolts, 'the most voltage of its input is not held', worked);
			leave('junction', model.junction ?? model.watts, 'its heat is not held: give the most temperature of its inside, "junction", with the heat its package takes on this board, "watts"', worked);
			if (worked && model.junction !== undefined && model.watts === undefined && figures?.is === 'regulator' && figures.package !== undefined && figures.thermal !== undefined) {
				assumed.watts = `${figures.thermal} \u00b0C/W from its inside to the air: a typical ${figures.package}'s, on little copper in still air`;
			}
			// How its junction follows its heat over time, by its package's curve of a part in it (D241).
			if (worked && figures?.is === 'regulator' && figures.network !== undefined && figures.networkOf !== undefined) {
				assumed.network = `its inside follows its heat over time by the transient thermal impedance of a ${figures.networkOf}, a single pulse on a small board, that of ${BASEHALF_BOARD_PACKAGE_NETWORK_FROM[figures.networkOf]}`;
			}
			break;
		case 'capacitor':
			// Its farads are its own, from its value; its rated voltage and its ripple current, where it gives none, are held to none
			// (D204, D206).
			leave('volts', model.volts, 'its rated voltage is not held', worked);
			leave('ripple', model.ripple, 'its ripple current is not held: give the ripple current its data sheet gives, "ripple", in amperes rms', worked);
			break;
		case 'inductor':
			// Its henries are its own, from its value; its rated current, where it gives none, is held to none (D206).
			leave('amps', model.amps, 'its rated current is not held', worked);
			break;
		case 'led':
			assume('volts', model.volts, `${figures?.is === 'led' ? figures.volts : 2} V at 20 mA: typical of its colour`, worked);
			leave('amps', model.amps, 'its most current is not held', worked);
			break;
		case 'diode':
			assume('volts', model.volts, `${BASEHALF_BOARD_DIODE.volts} V at ${amps(model.amps ?? BASEHALF_BOARD_DIODE.amps)}: a typical silicon rectifier's`, worked);
			leave('amps', model.amps, 'its forward current is not held', worked);
			leave('reverseVolts', model.reverseVolts, 'the voltage across it backward is not held', worked);
			leave('surge', model.surge, 'the most current of a pulse is not held: give its surge current, "surge", with the width it is given for, "surgeSeconds"', worked);
			break;
		case 'mosfet':
			assume('volts', model.volts, `${BASEHALF_BOARD_MOSFET.volts} V of its gate, from which it conducts: a typical small logic-level MOSFET's`, worked);
			assume('ohms', model.ohms, `${BASEHALF_BOARD_MOSFET.ohms} ohms while it conducts: a typical small logic-level MOSFET's`, worked);
			assume('switching', model.switching, `${BASEHALF_BOARD_MOSFET_SWITCHING * 1e6} microseconds to switch: a typical small logic-level MOSFET's`, worked);
			// Its body diode is in the circuit, on or off (D211).
			assume('diodeVolts', model.diodeVolts, `${BASEHALF_BOARD_MOSFET.diodeVolts} V at ${amps(BASEHALF_BOARD_MOSFET.diodeAmps)} of its body diode: a typical small MOSFET's, the AO3400A's`, worked);
			assume('diodeAmps', model.diodeAmps, `${amps(BASEHALF_BOARD_MOSFET.diodeAmps)}, the current its "diodeVolts" is at: a typical small MOSFET's`, worked && model.diodeVolts !== undefined);
			leave('amps', model.amps, 'its most current is not held', worked);
			leave('junction', model.junction ?? model.watts, 'its heat is not held: give the most temperature of its junction, "junction", or the heat it takes, "watts"', worked);
			leave('pulse', model.pulse, 'the most current of a pulse is not held: give its pulsed drain current, "pulse", with the width it is given for, "pulseSeconds", where its data sheet gives one', worked);
			// A MOSFET a winding's current may go on through in avalanche: its breakdown voltage, and the energy it takes (D211).
			assume('drainVolts', model.drainVolts, `${BASEHALF_BOARD_MOSFET.drainVolts} V of its drain over its source, at which it avalanches: a typical small MOSFET's, the AO3400A's`, worked && avalanches);
			leave('avalanche', model.avalanche, 'the energy it takes in an avalanche is not held, and an avalanche is over its rating: give its single pulse avalanche energy, "avalanche", in joules, where its data sheet gives one', worked && avalanches);
			break;
		case 'bridge':
			assume('ohms', model.ohms, `${BASEHALF_BOARD_BRIDGE.ohms} ohms each switch: a typical bridge's`, worked);
			assume('diodeVolts', model.diodeVolts, `${BASEHALF_BOARD_BRIDGE.diodeVolts} V each diode at ${amps(BASEHALF_BOARD_BRIDGE.diodeAmps)}, along whose curve a coasting motor's current goes on: a typical bridge's`, worked);
			assume('diodeAmps', model.diodeAmps, `${amps(BASEHALF_BOARD_BRIDGE.diodeAmps)}, the current its "diodeVolts" is at: a typical bridge's`, worked && model.diodeVolts !== undefined);
			leave('amps', model.amps, 'the most current of an output is not held', worked);
			leave('inputVolts', model.inputVolts, 'the most voltage of its VM is not held', worked);
			break;
		case 'stepper':
			assume('steps', model.steps, `${BASEHALF_BOARD_STEPPER.steps} full steps a turn: a typical stepper's`);
			assume('microsteps', model.microsteps, 'read from MS1, MS2, and MS3 by the table of a typical step driver: low, low, low a full step to high, high, high a sixteenth', ['MS1', 'MS2', 'MS3'].some(pin => part.nodes.has(pin)));
			// Its coils, by which its torque falls with its speed and its driver draws from VM (D238).
			assume('rated', model.rated, `${amps(BASEHALF_BOARD_STEPPER.rated)} rated in each coil: a typical NEMA 17 stepper's`, worked || world);
			assume('limit', model.limit, 'its rated current held in each coil by its driver', worked || world);
			assume('ohms', model.ohms, `${BASEHALF_BOARD_STEPPER.ohms} ohms of each coil: a typical NEMA 17 stepper's`, worked || world);
			assume('henries', model.henries, `${BASEHALF_BOARD_STEPPER.henries * 1000} mH of each coil: a typical NEMA 17 stepper's`, world);
			leave('inputVolts', model.inputVolts, 'the most voltage of its VM is not held', worked);
			assume('torque', model.torque, `${BASEHALF_BOARD_STEPPER.torque} N m of holding torque: a typical NEMA 17 stepper's`, world);
			assume('inertia', model.inertia, `${BASEHALF_BOARD_STEPPER.inertia} g cm^2 of its rotor: a typical NEMA 17 stepper's`, world);
			assume('detent', model.detent, `${BASEHALF_BOARD_STEPPER.detent} N m of detent torque: a typical NEMA 17 stepper's`, world);
			break;
		case 'servo':
			assume('pulse', model.pulse, `${BASEHALF_BOARD_SERVO.pulse[0]} to ${BASEHALF_BOARD_SERVO.pulse[1]} microseconds for the ends of its travel: the widths most firmware sends`);
			assume('angle', model.angle, `${BASEHALF_BOARD_SERVO.angle} degrees of travel: a typical micro servo's`);
			assume('speed', model.speed, `${BASEHALF_BOARD_SERVO.speed} s for 60 degrees: a typical micro servo's`);
			// Its motor's currents at the voltage of its figures, by which it draws from its VCC and turns at its voltage (D236).
			assume('volts', model.volts, `${BASEHALF_BOARD_SERVO.volts} V, at which its torque, its speed, and its currents are given: a typical micro servo's`, worked);
			assume('stall', model.stall, `${amps(BASEHALF_BOARD_SERVO.stall)} held: a typical micro servo's`, worked);
			assume('noLoad', model.noLoad, `${amps(BASEHALF_BOARD_SERVO.noLoad)} turning with nothing on it: a typical micro servo's`, worked);
			assume('idle', model.idle, `${amps(BASEHALF_BOARD_SERVO.idle)} at rest: a typical micro servo's`, worked);
			assume('torque', model.torque, `${BASEHALF_BOARD_SERVO.torque} N m of stall torque: a typical micro servo's`, world);
			assume('inertia', model.inertia, `${BASEHALF_BOARD_SERVO.inertia} g cm^2 of its rotor through its gears: a typical micro servo's`, world);
			// The change of its pulse within which it does not drive (D214).
			assume('deadBand', model.deadBand, `${BASEHALF_BOARD_SERVO.deadBand} microseconds of its pulse, within which it does not move: a typical micro servo's, the SG90's`);
			break;
		case 'motor':
			assume('volts', model.volts, `${BASEHALF_BOARD_MOTOR.volts} V rated: a typical small DC gear motor's`, worked);
			assume('rpm', model.rpm, `${BASEHALF_BOARD_MOTOR.rpm} rpm at its rated voltage with nothing on its shaft: a typical small DC gear motor's`, worked);
			assume('stall', model.stall, `${amps(BASEHALF_BOARD_MOTOR.stall)} with its shaft held: a typical small DC gear motor's`, worked);
			assume('noLoad', model.noLoad, `${amps(BASEHALF_BOARD_MOTOR.noLoad)} with nothing on its shaft: a typical small DC gear motor's`, worked);
			assume('seconds', model.seconds, `${BASEHALF_BOARD_MOTOR.seconds} s of its time constant: a typical small DC gear motor's`, worked);
			assume('henries', model.henries, 'what gives its winding a time constant of 0.5 ms: a typical small DC gear motor\'s', worked);
			leave('rated', model.rated, 'the torque its gearbox passes is not held', world);
			break;
		case 'sensor':
			for (const field of model.typical ?? []) {
				assume(field, undefined, field === 'amps' ? `${amps(BASEHALF_BOARD_SMALL_PART_AMPS)} drawn from VCC: a typical small part's` : `${BASEHALF_BOARD_SMALL_PART_OUTPUT_OHMS} ohms of each output: a typical small part's`, worked);
			}
			break;
		case 'clock':
		case 'reset':
		case 'logic':
		case 'ssd1306':
			assume('amps', model.amps, `${amps(BASEHALF_BOARD_SMALL_PART_AMPS)} drawn from VCC: a typical small part's`, worked);
			break;
		case 'i2c':
		case 'spi':
			assume('amps', model.amps, `${amps(BASEHALF_BOARD_SMALL_PART_AMPS)} drawn from VCC: a typical small part's`, worked);
			// A part of a data sheet's register map is held to the fastest clock its data sheet gives, or to none (D207).
			if (model.map) {
				leave('hertz', model.map.hertz, 'the speed of its bus\'s clock is not held: give the most its data sheet gives, "hertz"');
			}
			break;
	}
	const anyAssumed = Object.keys(assumed).length > 0, anyUnchecked = Object.keys(unchecked).length > 0;
	return anyAssumed || anyUnchecked ? { ...anyAssumed ? { assumed } : {}, ...anyUnchecked ? { unchecked } : {} } : undefined;
}
