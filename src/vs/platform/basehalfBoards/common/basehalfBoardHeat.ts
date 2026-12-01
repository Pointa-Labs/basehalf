/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardModel, IBaseHalfBoardBody, IBaseHalfBoardCircuit } from './basehalfBoardCircuit.js';
import { baseHalfBoardNoiseOf } from './basehalfBoardGiven.js';

/**
 * Heat (docs/specs/world-running.md, "Heat"): a heater that turns the power
 * the circuit gives it into the heat of a body, a thermistor whose
 * resistance follows the temperature of the body it reads, a fan that adds
 * to a body's loss by its speed, and the body itself, which follows its
 * closed form from one moment of the run to the next. The bodies are
 * followed where the actuators are, in the one place where a part's state
 * follows time (`BaseHalfBoardActuators.follow`); nothing here knows a world
 * or the circuit's solve, which gives each heater's power.
 */

/** The models of heat, as `is` names them, and the fields of each beside `is`. */
export const BASEHALF_BOARD_HEAT_MODELS = ['heater', 'thermistor'] as const;
export const BASEHALF_BOARD_HEAT_FIELDS: Readonly<Record<typeof BASEHALF_BOARD_HEAT_MODELS[number], readonly string[]>> = {
	heater: ['body', 'ohms', 'watts', 'volts'],
	thermistor: ['body', 'ohms', 'beta', 'table']
};
/** The fields of a body of a board file. */
export const BASEHALF_BOARD_BODY_FIELDS: readonly string[] = ['capacity', 'loss', 'most', 'start'];

/** Degrees Celsius are kelvin less this. */
export const BASEHALF_BOARD_KELVIN = 273.15;
/** The temperature at which a thermistor's `ohms` are its resistance, in degrees Celsius. */
export const BASEHALF_BOARD_THERMISTOR_AT = 25;
/**
 * The share of its resistance by which a thermistor's own has to move from
 * what the circuit was last worked out with before it is worked out again:
 * on a divider read against the chip's own supply, it moves the reading of a
 * 10-bit measuring by a quarter of a step at most (docs/specs/world-running.md,
 * "Heaters, thermistors, and fans").
 */
export const BASEHALF_BOARD_THERMISTOR_SHARE = 0.001;

/** The samples of a body in a report, at most, the first with them, as a joint's: what a request's `every` may ask (D195). */
const SAMPLES_MOST = 2001;
/** The time between two readings of a sensor of temperature whose model gives none, in seconds: a millisecond, as every sensor's (D210). */
const SENSOR_EVERY = 0.001;

/** A heater's resistance, and its rating where it has one: its watts, or the power of its volts across its ohms. */
export function baseHalfBoardHeaterFigures(model: Extract<BaseHalfBoardModel, { is: 'heater' }>): { readonly ohms: number; readonly rating: number | undefined } {
	const ohms = model.ohms ?? model.volts! * model.volts! / model.watts!;
	return { ohms, rating: model.watts ?? (model.volts !== undefined ? model.volts * model.volts / ohms : undefined) };
}

/**
 * A thermistor's resistance at a temperature in degrees Celsius: by its beta,
 * `ohms` * e^(`beta` * (1/T - 1/298.15)) at T kelvin; or between two points
 * of its table, the logarithm of its resistance a straight line against 1/T,
 * and beyond the table's ends the line of its two last points.
 */
export function baseHalfBoardThermistorOhms(model: Extract<BaseHalfBoardModel, { is: 'thermistor' }>, celsius: number): number {
	const inverse = 1 / (celsius + BASEHALF_BOARD_KELVIN);
	const table = model.table;
	if (!table) {
		return model.ohms! * Math.exp(model.beta! * (inverse - 1 / (BASEHALF_BOARD_THERMISTOR_AT + BASEHALF_BOARD_KELVIN)));
	}
	let piece = 0;
	while (piece < table.length - 2 && celsius > table[piece + 1][0]) {
		piece++;
	}
	const [[fromCelsius, fromOhms], [toCelsius, toOhms]] = [table[piece], table[piece + 1]];
	const fromInverse = 1 / (fromCelsius + BASEHALF_BOARD_KELVIN), toInverse = 1 / (toCelsius + BASEHALF_BOARD_KELVIN);
	return Math.exp(Math.log(fromOhms) + (Math.log(toOhms) - Math.log(fromOhms)) * (inverse - fromInverse) / (toInverse - fromInverse));
}

/**
 * A body's temperature after a time, in seconds, from a temperature, with
 * its heaters' power and its loss as they were over that time
 * (docs/specs/world-running.md, "How a body follows time"): the closed form
 * Tinf + (T0 - Tinf) e^(-t G / C), with Tinf = Tair + P / G. Where the air
 * goes in a straight line from `air` to `airAfter` over the time (D210), the
 * closed form of that: Tinf(t) - b C / G + (T0 - Tinf(0) + b C / G) e^(-t G / C),
 * with b the air's rate, which is exact for air that changes so.
 */
export function followBaseHalfBoardBody(celsius: number, air: number, capacity: number, loss: number, watts: number, time: number, airAfter = air): number {
	const toward = air + watts / loss;
	if (airAfter === air) {
		return toward + (celsius - toward) * Math.exp(-time * loss / capacity);
	}
	const lag = (airAfter - air) / time * capacity / loss;
	return toward + (airAfter - air) - lag + (celsius - toward + lag) * Math.exp(-time * loss / capacity);
}

/**
 * When, in seconds after its start, a body that goes from `celsius` toward
 * `toward` with a rate of `loss` over `capacity` comes above `most`: nothing
 * where it does not.
 */
function crossing(celsius: number, toward: number, capacity: number, loss: number, most: number): number | undefined {
	if (!(toward > most)) {
		return undefined;
	}
	if (celsius >= most) {
		return 0;
	}
	return capacity / loss * Math.log((celsius - toward) / (most - toward));
}

/** What the report says of a body (docs/specs/world-running.md, "In a board's report: heat"). */
export interface IBaseHalfBoardRunBody {
	readonly start: number;
	readonly end: number;
	readonly least: number;
	readonly most: number;
	/** When it was at its most first, in seconds. */
	readonly at: number;
	readonly samples: readonly number[];
}

/** What the report says of a heater: its body, the share of the run's time it carried a current, and the energy it turned into heat, in joules. */
export interface IBaseHalfBoardRunHeater {
	readonly body: string;
	readonly on: number;
	readonly joules: number;
}

/** The heat of a run in its report: the time between two samples, the bodies, the heaters, and a note of why its heaters gave nothing. */
export interface IBaseHalfBoardRunHeat {
	readonly every: number;
	readonly bodies: Readonly<Record<string, IBaseHalfBoardRunBody>>;
	readonly heaters?: Readonly<Record<string, IBaseHalfBoardRunHeater>>;
	readonly note?: string;
}

/** What a body is at a moment of a run. */
export interface IBaseHalfBoardBodyNow {
	/** Its temperature, in degrees Celsius. */
	readonly celsius: number;
	/** The power its heaters gave it over the last moment it was followed through, in watts. */
	readonly watts: number;
	/** How long a heater of it carried a current from the start, in seconds: a heater was on in a span where this grew over it (D189). */
	readonly heated: number;
}

interface IBody {
	readonly name: string;
	readonly figures: IBaseHalfBoardBody;
	celsius: number;
	readonly start: number;
	least: number;
	most: { celsius: number; at: number };
	readonly samples: number[];
	watts: number;
	/** How long a heater of it carried a current, in seconds. */
	heated: number;
	/** Whether it was found above its `most`. */
	hot: boolean;
}

interface IHeater {
	readonly part: string;
	readonly body: IBody;
	joules: number;
	on: number;
}

interface IThermistor {
	readonly part: string;
	readonly model: Extract<BaseHalfBoardModel, { is: 'thermistor' }>;
	readonly body: IBody | undefined;
	/** The resistance the circuit was last worked out with. */
	ohms: number;
}

/**
 * An analog sensor of temperature (D210): its outputs, the body it is on or
 * the air, its readings at its `every`, each out after its `delay` with its
 * noise, and what it reads now.
 */
interface ITemperatureSensor {
	readonly part: string;
	readonly outputs: readonly string[];
	readonly body: IBody | undefined;
	readonly every: number;
	readonly delay: number;
	readonly deviation: number;
	readonly noise: (deviation: number) => number;
	/** When its next reading is made, in seconds. */
	next: number;
	/** Its readings on their way out, each with when it comes out. */
	readonly queue: { readonly at: number; readonly celsius: number }[];
	celsius: number;
}

interface IFan {
	readonly part: string;
	readonly body: IBody;
	readonly loss: number;
}

/**
 * When, in seconds after its start, a body that follows `celsiusAfter` comes
 * above `most` within `time`, found by halves to a nanosecond: the span is
 * short, and the body passes `most` once within it (D210).
 */
function crossingMoving(celsiusAfter: (span: number) => number, most: number, time: number): number {
	let low = 0, high = time;
	while (high - low > 1e-9) {
		const middle = (low + high) / 2;
		if (celsiusAfter(middle) > most) {
			high = middle;
		} else {
			low = middle;
		}
	}
	return high;
}

/** A temperature as a report and a message give it: to a hundredth of a degree. */
function celsiusOf(value: number): number {
	return Math.round(value * 100) / 100 + 0;
}

/** A figure to three figures. */
function figure(value: number): number {
	return value === 0 ? 0 : Number(value.toPrecision(3));
}

function seconds(value: number): number {
	return Math.round(value * 1e6) / 1e6;
}

/** A list of names in words: "J5", "J5 and J6", "J5, J6, and J7". */
function listed(names: readonly string[]): string {
	return names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

/** What a finding of heat says, with its time in seconds: a body above its `most`, at the body, at no pin. */
export type BaseHalfBoardHeatFound = (kind: 'too hot', where: string, at: number, message: string, pins: readonly string[]) => void;

/**
 * The bodies of a board while it runs, with the heaters that heat them, the
 * thermistors that read them, and the fans that cool them: what each body's
 * temperature is, what the circuit takes of each thermistor, and what the
 * report says of them.
 */
export class BaseHalfBoardHeat {

	private readonly bodiesByName = new Map<string, IBody>();
	private readonly heaters: IHeater[] = [];
	private readonly thermistors: IThermistor[] = [];
	private readonly sensors: ITemperatureSensor[] = [];
	private readonly fans: IFan[] = [];
	/** The bodies by name, in the order of the file. */
	readonly bodies: readonly string[];

	constructor(
		circuit: IBaseHalfBoardCircuit,
		/** The temperature of the air at a moment, in degrees Celsius: a number, or what the run is given over time (D210). */
		private readonly air: (at: number) => number,
		private readonly found: BaseHalfBoardHeatFound
	) {
		for (const [name, figures] of circuit.bodies ?? []) {
			const start = figures.start ?? air(0);
			this.bodiesByName.set(name, { name, figures, celsius: start, start, least: start, most: { celsius: start, at: 0 }, samples: [], watts: 0, heated: 0, hot: false });
		}
		this.bodies = [...this.bodiesByName.keys()];
		for (const part of circuit.parts) {
			const model = part.model;
			if (model.is === 'heater') {
				const body = this.bodiesByName.get(model.body);
				if (body) {
					this.heaters.push({ part: part.name, body, joules: 0, on: 0 });
				}
			} else if (model.is === 'thermistor') {
				const body = model.body === undefined ? undefined : this.bodiesByName.get(model.body);
				this.thermistors.push({ part: part.name, model, body, ohms: baseHalfBoardThermistorOhms(model, body?.celsius ?? air(0)) });
			} else if (model.is === 'sensor' && model.senses === 'temperature') {
				// An analog sensor of temperature reads its body, or the air, as a thermistor does (D210): before its first reading comes
				// out it reads what it reads at the start, as it read so before the run.
				const body = model.body === undefined ? undefined : this.bodiesByName.get(model.body);
				const every = model.every ?? SENSOR_EVERY;
				this.sensors.push({
					part: part.name, outputs: model.outputs, body, every, delay: model.delay ?? 0, deviation: model.noise ?? 0,
					noise: baseHalfBoardNoiseOf(`${part.name}.${model.outputs[0]}`), next: every, queue: [], celsius: body?.celsius ?? air(0)
				});
			} else if (model.is === 'motor' && model.cools !== undefined && model.loss !== undefined) {
				const body = this.bodiesByName.get(model.cools);
				if (body) {
					this.fans.push({ part: part.name, body, loss: model.loss });
				}
			}
		}
		// A body that starts above the most it takes is so from the start.
		for (const body of this.bodiesByName.values()) {
			if (body.figures.most !== undefined && body.celsius > body.figures.most) {
				this.tooHot(body, 0, 0, body.celsius, true);
			}
		}
	}

	/** Whether the board has anything of heat: a body, or a thermistor or a sensor of temperature that reads the air. */
	get any(): boolean {
		return this.bodiesByName.size > 0 || this.thermistors.length > 0 || this.sensors.length > 0;
	}

	/**
	 * Follows every body from `from` to `at`, in seconds, with what each
	 * heater gave in that time, in watts, and each fan's speed over it, as a
	 * share of its speed at its `rpm`; then each thermistor takes its body's
	 * temperature, and keeps the resistance the circuit is worked out with
	 * where it moved by less than its share. Answers whether a thermistor's
	 * changed.
	 */
	follow(from: number, at: number, watts: (heater: string) => number | undefined, speed: (fan: string) => number): boolean {
		const time = at - from;
		if (!(time > 0)) {
			return false;
		}
		const given = new Map<IBody, number>();
		for (const heater of this.heaters) {
			const power = Math.max(0, watts(heater.part) ?? 0);
			heater.joules += power * time;
			if (power > 0) {
				heater.on += time;
			}
			given.set(heater.body, (given.get(heater.body) ?? 0) + power);
		}
		const lost = new Map<IBody, number>();
		for (const fan of this.fans) {
			lost.set(fan.body, (lost.get(fan.body) ?? 0) + fan.loss * Math.abs(speed(fan.part)));
		}
		// The air at the span's two ends, in a straight line between (D210): a number gives one air throughout.
		const airFrom = this.air(from), airTo = this.air(at);
		for (const body of this.bodiesByName.values()) {
			const power = given.get(body) ?? 0;
			const loss = body.figures.loss + (lost.get(body) ?? 0);
			const before = body.celsius;
			body.celsius = followBaseHalfBoardBody(before, airFrom, body.figures.capacity, loss, power, time, airTo);
			body.watts = power;
			if (power > 0) {
				body.heated += time;
			}
			body.least = Math.min(body.least, body.celsius);
			if (body.celsius > body.most.celsius) {
				body.most = { celsius: body.celsius, at };
			}
			const most = body.figures.most;
			if (most !== undefined && !body.hot && body.celsius > most) {
				// Where the air moved within the span, the moment it passed is found on its closed form by halves (D210).
				const after = airTo === airFrom ? crossing(before, airFrom + power / loss, body.figures.capacity, loss, most) ?? time
					: crossingMoving(span => followBaseHalfBoardBody(before, airFrom, body.figures.capacity, loss, power, span, airFrom + (airTo - airFrom) * span / time), most, time);
				const airThen = airFrom + (airTo - airFrom) * Math.min(time, after) / time;
				this.tooHot(body, from + Math.min(time, after), power, airThen + power / loss, false, airThen);
			}
		}
		let changed = false;
		for (const thermistor of this.thermistors) {
			const ohms = baseHalfBoardThermistorOhms(thermistor.model, thermistor.body?.celsius ?? airTo);
			if (Math.abs(ohms - thermistor.ohms) > BASEHALF_BOARD_THERMISTOR_SHARE * thermistor.ohms) {
				thermistor.ohms = ohms;
				changed = true;
			}
		}
		// Each sensor of temperature reads at its own times within the span, its body as it is at the span's end, a millisecond at most,
		// or the air of that moment; each reading comes out after its delay (D210).
		for (const sensor of this.sensors) {
			while (sensor.next <= at + 1e-12) {
				const celsius = (sensor.body ? sensor.body.celsius : this.air(sensor.next)) + sensor.noise(sensor.deviation);
				sensor.queue.push({ at: sensor.next + sensor.delay, celsius });
				sensor.next = Math.round((sensor.next + sensor.every) * 1e9) / 1e9;
			}
			while (sensor.queue.length > 0 && sensor.queue[0].at <= at + 1e-12) {
				const reading = sensor.queue.shift()!.celsius;
				changed = changed || reading !== sensor.celsius;
				sensor.celsius = reading;
			}
		}
		return changed;
	}

	/** A body above its `most`, found once, with what heats it, where that would hold it, and what reads it: the air where nothing else does, and its start where it starts so. */
	private tooHot(body: IBody, at: number, watts: number, toward: number, starts: boolean, air = this.air(at)): void {
		body.hot = true;
		const most = body.figures.most!;
		const degrees = (value: number) => `${figure(value)} \u00b0C`;
		const heaters = this.heaters.filter(heater => heater.body === body).map(heater => heater.part);
		const readers = this.thermistors.filter(thermistor => thermistor.body === body).map(thermistor => thermistor.part);
		const heats = starts ? `it starts at ${degrees(body.start)}`
			: watts > 0 ? `${heaters.length === 1 ? `its heater ${heaters[0]} gives` : `its heaters ${listed(heaters)} give`} it ${figure(watts)} W, which would hold it at ${degrees(toward)}`
				: `the air around it, at ${degrees(air)}, warms it`;
		const read = readers.length === 0
			? `No thermistor reads it, so the firmware cannot tell its temperature: a thermistor whose "body" is "${body.name}", on a pin the chip measures, lets it.`
			: `${readers.length === 1 ? `The thermistor ${readers[0]} reads` : `The thermistors ${listed(readers)} read`} it.`;
		const fix = watts > 0 ? ` Firmware that switches ${heaters.length === 1 ? 'the heater' : 'the heaters'} off below ${degrees(most)} keeps it there.` : '';
		this.found('too hot', body.name, at, `${body.name} is above ${degrees(most)}, the most it takes, from ${seconds(at)} s: ${heats}. ${read}${fix}`, []);
	}

	/** The resistance of each thermistor that the circuit is worked out with now, by its part, and what each output of a sensor of temperature reads, by its output, into `values`. */
	variables(values: Map<string, number>): void {
		for (const thermistor of this.thermistors) {
			values.set(thermistor.part, thermistor.ohms);
		}
		for (const sensor of this.sensors) {
			for (const output of sensor.outputs) {
				values.set(`${sensor.part}.${output}`, sensor.celsius);
			}
		}
	}

	/** Takes a sample of every body: at 0, and at each `every` of the run. */
	sample(): void {
		for (const body of this.bodiesByName.values()) {
			if (body.samples.length < SAMPLES_MOST) {
				body.samples.push(celsiusOf(body.celsius));
			}
		}
	}

	/** What a body is now. */
	now(name: string): IBaseHalfBoardBodyNow | undefined {
		const body = this.bodiesByName.get(name);
		return body && { celsius: body.celsius, watts: body.watts, heated: body.heated };
	}

	/** What the report says of the heat of a run that ran so long, sampled so often; `worked` is whether the currents were worked out. */
	report(ran: number, every: number, worked: boolean): IBaseHalfBoardRunHeat {
		const bodies: Record<string, IBaseHalfBoardRunBody> = {};
		for (const body of this.bodiesByName.values()) {
			bodies[body.name] = { start: celsiusOf(body.start), end: celsiusOf(body.celsius), least: celsiusOf(body.least), most: celsiusOf(body.most.celsius), at: seconds(body.most.at), samples: [...body.samples] };
		}
		const heaters: Record<string, IBaseHalfBoardRunHeater> = {};
		for (const heater of this.heaters) {
			heaters[heater.part] = { body: heater.body.name, on: ran > 0 ? Math.round(heater.on / ran * 1000) / 1000 : 0, joules: figure(heater.joules) };
		}
		return {
			every, bodies,
			...this.heaters.length > 0 ? { heaters } : {},
			...!worked && (this.heaters.length > 0 || this.thermistors.length > 0) ? { note: 'The currents of the board are not worked out, so its heaters gave no heat, and a pin on a thermistor read what the request gave it: the currents need a supply, and every resistor its ohms.' } : {}
		};
	}
}
