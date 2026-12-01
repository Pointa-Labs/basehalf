/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardSetting, BaseHalfBoardTimeUnit, IBaseHalfBoardAlarm, IBaseHalfBoardCount, IBaseHalfBoardCrystal } from './basehalfBoardRegisterMap.js';

/**
 * The count of a part that keeps time while a board runs
 * (docs/specs/board-running.md, "A part that keeps time", D213): its
 * registers, which hold the seconds to the years in BCD, go on at each step
 * of its divider, once each 32768 cycles of its crystal, and carry as a
 * calendar does; its divider restarts where its data sheet says; its
 * oscillator runs while it has power and its expression lets it, and where
 * it stops its flag is set; and its alarms set their flags at its steps. The
 * part of registers it belongs to tells it its power and each write, and
 * reads and writes its registers for it; nothing here knows the bus or the
 * circuit.
 */

/** The cycles of its crystal in one step: these parts divide 32.768 kHz by two to the fifteenth for their seconds. */
export const BASEHALF_BOARD_COUNT_CYCLES = 32768;
/** The most alarms a report lists. */
const MOST = 200;

/** How the count reads and writes the registers of its part. */
export interface IBaseHalfBoardCountRegisters {
	/** The value of a field or a register by its name. */
	value(name: string): number;
	/** Puts a field or a register by its name to a value, as the part's own count does, whatever a write of the bus may do to it. */
	set(name: string, value: number): void;
	/** Works a setting out from the registers as they hold now. */
	setting(setting: BaseHalfBoardSetting): number;
}

/** What a count did in a run, for its part's report. */
export interface IBaseHalfBoardRunClock {
	readonly hertz: number;
	readonly ppm?: number;
	readonly spread?: string;
	readonly start?: string;
	readonly end?: string;
	readonly steps: number;
	readonly battery?: readonly (readonly [number, number])[];
	readonly stopped?: readonly (readonly [number, number])[];
	readonly alarms?: readonly { readonly flag: string; readonly at: number }[];
	readonly note?: string;
}

/**
 * The date and time a part that keeps time holds at the run's start (D213):
 * `2024-02-28T23:59:50`, or with a space for the `T`, its seconds whole, a
 * year from 2000 to 2099, and a date its month has. Its text, or the reason
 * it is none.
 */
export function baseHalfBoardTimeText(value: unknown): { readonly time?: string; readonly problem?: string } {
	const words = 'a date and a time as "2024-02-28T23:59:50", its seconds whole, a year from 2000 to 2099';
	const found = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})$/.exec(value.trim()) : null;
	if (!found) {
		return { problem: `is ${words}` };
	}
	const [year, month, date, hour, minute, second] = found.slice(1).map(Number);
	const days = [31, year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
	if (year < 2000 || year > 2099) {
		return { problem: `is ${words}, and ${year} is outside them: a part counts its year in two digits` };
	}
	if (month < 1 || month > 12 || date < 1 || date > days || hour > 23 || minute > 59 || second > 59) {
		return { problem: `is ${words}, and ${value} is no date and time of the calendar` };
	}
	return { time: `${found[1]}-${found[2]}-${found[3]}T${found[4]}:${found[5]}:${found[6]}` };
}

/** A number of two BCD digits, each digit as it is, so that 0x7F is 85. */
function fromBcd(value: number): number {
	return Math.floor(value / 16) * 10 + value % 16;
}

function toBcd(value: number): number {
	return Math.floor(value / 10) * 16 + value % 10;
}

/** The days of a month of a year in two digits: February has 29 in a year divisible by 4, the year 00 among them. */
function daysOf(month: number, year: number): number {
	return [31, year % 4 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 31;
}

/** A time in seconds to a millionth, as a report says it. */
function seconds(at: number): number {
	return Math.round(at * 1e6) / 1e6;
}

/** Spans of time, each from its start to its end or to the end of the run. */
class Spans {
	readonly spans: [number, number][] = [];
	private from: number | undefined;

	get on(): boolean {
		return this.from !== undefined;
	}

	up(at: number): void {
		if (this.from === undefined) {
			this.from = at;
		}
	}

	down(at: number): void {
		if (this.from !== undefined) {
			if (this.spans.length < MOST) {
				this.spans.push([seconds(this.from), seconds(at)]);
			}
			this.from = undefined;
		}
	}

	report(end: number): readonly (readonly [number, number])[] | undefined {
		const all = this.from !== undefined && this.spans.length < MOST ? [...this.spans, [seconds(this.from), seconds(end)] as [number, number]] : this.spans;
		return all.length > 0 ? all : undefined;
	}
}

export class BaseHalfBoardRegisterCount {
	/** Where it runs from now: nothing, its supply, or its battery. */
	private from: 'none' | 'supply' | 'battery' = 'none';
	/** Whether the oscillator of a new part has started: one whose battery came first waits for its supply. */
	private started = false;
	/** Whether its oscillator runs, and whether its divider is held, as its expressions said last. */
	private oscillating = false;
	private held = false;
	/** When its divider last restarted, from which its steps and its waves are timed. */
	private restartAt = 0;
	/** When its next step comes: Infinity while it does not count. */
	private nextStep = Infinity;
	/** The seconds of one step on its crystal. */
	readonly period: number;
	private steps = 0;
	private readonly onBattery = new Spans();
	private readonly stopped = new Spans();
	private readonly set: { readonly flag: string; readonly at: number }[] = [];
	/** Whether each alarm that sets at the start of a match matched at the step before. */
	private readonly matched: boolean[];
	private startText: string | undefined;
	private note: string | undefined;

	constructor(
		private readonly count: IBaseHalfBoardCount,
		private readonly crystal: IBaseHalfBoardCrystal | undefined,
		private readonly alarms: readonly IBaseHalfBoardAlarm[],
		private readonly registers: IBaseHalfBoardCountRegisters
	) {
		this.period = BASEHALF_BOARD_COUNT_CYCLES / (crystal?.hertz ?? BASEHALF_BOARD_COUNT_CYCLES);
		this.matched = alarms.map(() => false);
	}

	/** The registers by their numbers that the units of the count are in, which a read reads as they were at its start. */
	static registersOf(count: IBaseHalfBoardCount, registerOf: (name: string) => number | undefined): Set<number> {
		const found = new Set<number>();
		for (const name of [...count.units.values(), count.twelve, count.century]) {
			const register = name === undefined ? undefined : registerOf(name);
			if (register !== undefined) {
				found.add(register);
			}
		}
		return found;
	}

	/** Whether its oscillator runs now. */
	get runs(): boolean {
		return this.oscillating;
	}

	/** Whether it counts now: it has power, its oscillator runs, and its divider is not held. */
	private get counting(): boolean {
		return this.from !== 'none' && this.started && this.oscillating && !this.held;
	}

	/** When its next step comes, Infinity while it does not count. */
	get next(): number {
		return this.nextStep;
	}

	/** The time from which its waves are timed: its first step after its divider last restarted. */
	get firstStep(): number {
		return this.restartAt + this.count.first * this.period;
	}

	// --- power

	/**
	 * Its power came where it had none: a new part, its registers as after a
	 * reset, which its part put back. Its oscillator starts with its supply,
	 * and with its battery only where it was set before the run.
	 */
	powerUp(at: number, from: 'supply' | 'battery', set: boolean): void {
		this.from = from;
		this.started = from === 'supply' || set;
		if (from === 'battery') {
			this.onBattery.up(at);
		}
		this.oscillating = false;
		this.held = false;
		this.evaluate(at, true);
	}

	/** It goes from its supply to its battery or back: no power-down, so its count goes on. */
	switchTo(at: number, from: 'supply' | 'battery'): void {
		this.catchUp(at);
		this.from = from;
		if (from === 'battery') {
			this.onBattery.up(at);
		} else {
			this.onBattery.down(at);
		}
		if (from === 'supply' && !this.started) {
			this.started = true;
		}
		this.evaluate(at);
	}

	/** Neither its supply nor its battery gives it power: it stops, and what it held is lost. */
	powerDown(at: number): void {
		this.catchUp(at);
		this.from = 'none';
		this.onBattery.down(at);
		if (this.oscillating) {
			this.stopped.up(at);
		}
		this.oscillating = false;
		this.nextStep = Infinity;
	}

	/**
	 * After a write or a change of its power: whether its oscillator runs and
	 * whether its divider is held, by its expressions. Where its oscillator
	 * stops, its flag is set; where it starts again, or its divider is let
	 * go, its divider restarts.
	 */
	evaluate(at: number, fresh = false): void {
		const oscillating = this.from !== 'none' && this.started && (this.count.oscillator === undefined || this.registers.setting(this.count.oscillator) !== 0);
		const held = this.count.hold !== undefined && this.registers.setting(this.count.hold) !== 0;
		const before = this.counting;
		if (this.oscillating && !oscillating) {
			this.stopped.up(at);
			if (this.count.stopped !== undefined) {
				this.registers.set(this.count.stopped, 1);
			}
		} else if (!this.oscillating && oscillating) {
			this.stopped.down(at);
		}
		const restart = (oscillating && !this.oscillating) || (this.held && !held) || fresh;
		this.oscillating = oscillating;
		this.held = held;
		if (restart) {
			this.restart(at);
		} else if (before && !this.counting) {
			this.nextStep = Infinity;
		}
	}

	/** Its divider restarts: its first step is its `first` from now (D213). */
	restart(at: number): void {
		this.restartAt = at;
		this.nextStep = this.counting ? at + this.count.first * this.period : Infinity;
	}

	// --- the time

	/**
	 * The count holds a date and a time set before the run (D213): in its
	 * 24-hour form, the day of the week of the date (Monday 1 to Sunday 7 on a
	 * count of 1 to 7, Sunday 0 on one of 0 to 6), the century 0, and its flag
	 * of a stopped oscillator clear.
	 */
	setTime(text: string): void {
		const [year, month, date, hour, minute, second] = text.split(/[-T:]/).map(Number);
		const iso = (new Date(Date.UTC(year, month - 1, date)).getUTCDay() + 6) % 7 + 1;
		const [least] = this.count.weekdays;
		this.put('second', second);
		this.put('minute', minute);
		if (this.count.twelve !== undefined) {
			this.registers.set(this.count.twelve, 0);
		}
		this.put('hour', hour);
		if (this.count.units.has('weekday')) {
			this.registers.set(this.count.units.get('weekday')!, least === 0 ? iso % 7 : iso);
		}
		this.put('date', date);
		this.put('month', month);
		this.put('year', year % 100);
		if (this.count.century !== undefined) {
			this.registers.set(this.count.century, 0);
		}
		if (this.count.stopped !== undefined) {
			this.registers.set(this.count.stopped, 0);
		}
		this.startText = this.text();
	}

	/** The time it was given for the run's start is lost: it had no power then. */
	lost(text: string): void {
		this.note = `It was given the time ${text} for the run's start, and it had no power then, so it lost it: it started as a new part when its power came.`;
	}

	/** Takes the time it holds at the run's start, for the report, where it was not given one. */
	began(): void {
		this.startText ??= this.text();
	}

	private put(unit: BaseHalfBoardTimeUnit, value: number): void {
		const name = this.count.units.get(unit);
		if (name !== undefined) {
			this.registers.set(name, toBcd(value));
		}
	}

	private unit(unit: BaseHalfBoardTimeUnit): number {
		const name = this.count.units.get(unit);
		return name === undefined ? 0 : fromBcd(this.registers.value(name));
	}

	/** What it holds as a date and a time in its 24-hour form, `2024-02-29T00:00:10`: its century bit 0 the 2000s and 1 the 2100s. */
	text(): string {
		const two = (value: number) => String(value).padStart(2, '0');
		let hour = this.unit('hour');
		if (this.count.twelve !== undefined && this.registers.value(this.count.twelve) === 1) {
			const raw = this.registers.value(this.count.units.get('hour')!);
			const pm = Math.floor(raw / 32) % 2 === 1;
			hour = fromBcd(raw % 32) % 12 + (pm ? 12 : 0);
		}
		const century = this.count.century !== undefined ? this.registers.value(this.count.century) : 0;
		return `${2000 + 100 * century + this.unit('year')}-${two(this.unit('month'))}-${two(this.unit('date'))}T${two(hour)}:${two(this.unit('minute'))}:${two(this.unit('second'))}`;
	}

	// --- its steps

	/** Makes the steps that fall at or before a time. */
	catchUp(to: number): void {
		while (this.nextStep <= to + 1e-12) {
			const at = this.nextStep;
			this.step(at);
			this.nextStep = this.counting ? at + this.period : Infinity;
		}
	}

	/** One step: the second goes on, each unit past its most carries into the next as a calendar does, and then the alarms are tested. */
	private step(at: number): void {
		this.steps++;
		this.carry();
		this.alarms.forEach((alarm, index) => {
			let made = 0;
			let all = true;
			for (const compare of alarm.compares) {
				if (compare.when !== undefined && this.registers.setting(compare.when) === 0) {
					continue;
				}
				made++;
				const unit = this.registers.value(this.count.units.get(compare.unit)!);
				const target = typeof compare.is === 'number' ? compare.is : this.registers.value(compare.is);
				if (unit !== target) {
					all = false;
				}
			}
			const sets = alarm.sets === 'every' ? all : all && made > 0 && !this.matched[index];
			this.matched[index] = all && made > 0;
			if (sets) {
				if (this.registers.value(alarm.flag) === 0 && this.set.length < MOST) {
					this.set.push({ flag: alarm.flag, at: seconds(at) });
				}
				this.registers.set(alarm.flag, 1);
			}
		});
	}

	private carry(): void {
		const second = this.unit('second') + 1;
		if (second <= 59) {
			return this.put('second', second);
		}
		this.put('second', 0);
		const minute = this.unit('minute') + 1;
		if (minute <= 59) {
			return this.put('minute', minute);
		}
		this.put('minute', 0);
		// The hour: in its 12-hour form from 11 to 12 turns AM and PM, and 12 PM to 12 AM is midnight; in its 24-hour form 23 to 0 is.
		const hourName = this.count.units.get('hour')!;
		if (this.count.twelve !== undefined && this.registers.value(this.count.twelve) === 1) {
			const raw = this.registers.value(hourName);
			const pm = Math.floor(raw / 32) % 2;
			const hour = fromBcd(raw % 32);
			const next = hour === 11 ? 12 : hour >= 12 ? 1 : hour + 1;
			const nextPm = hour === 11 ? 1 - pm : pm;
			this.registers.set(hourName, nextPm * 32 + toBcd(next));
			if (!(hour === 11 && pm === 1)) {
				return;
			}
		} else {
			const hour = this.unit('hour') + 1;
			if (hour <= 23) {
				return this.put('hour', hour);
			}
			this.put('hour', 0);
		}
		// Midnight: the day of the week and the date go on together.
		const weekdayName = this.count.units.get('weekday');
		if (weekdayName !== undefined) {
			const [least, most] = this.count.weekdays;
			const weekday = this.registers.value(weekdayName) + 1;
			this.registers.set(weekdayName, weekday > most || weekday < least ? least : weekday);
		}
		const month = this.unit('month'), year = this.unit('year');
		const date = this.unit('date') + 1;
		if (date <= daysOf(month, year)) {
			return this.put('date', date);
		}
		this.put('date', 1);
		if (month + 1 <= 12) {
			return this.put('month', month + 1);
		}
		this.put('month', 1);
		if (year + 1 <= 99) {
			return this.put('year', year + 1);
		}
		this.put('year', 0);
		if (this.count.century !== undefined) {
			this.registers.set(this.count.century, 1 - this.registers.value(this.count.century));
		}
	}

	// --- its waves

	/**
	 * Whether a wave of a frequency cut from its divider is low at a time: its
	 * edge `steps` falls at each step, so a wave whose falling edge does is let
	 * go for the half of each period before it and low for the half after.
	 */
	waveLow(at: number, hertz: number, steps: 'fall' | 'rise'): boolean {
		const halves = Math.floor((at - this.firstStep) * 2 * hertz + 1e-9);
		const even = ((halves % 2) + 2) % 2 === 0;
		return steps === 'fall' ? even : !even;
	}

	/** The time of the next edge after a time of a wave of a frequency cut from its divider. */
	waveEdge(after: number, hertz: number): number {
		const halves = Math.floor((after - this.firstStep) * 2 * hertz + 1e-9);
		return this.firstStep + (halves + 1) / (2 * hertz);
	}

	// --- the report

	report(end: number, air: number): IBaseHalfBoardRunClock {
		this.catchUp(end);
		const hertz = this.crystal?.hertz ?? BASEHALF_BOARD_COUNT_CYCLES;
		// The narrowest span of its crystal's spread that holds the air at the run's start.
		const spans = (this.crystal?.ppm ?? []).filter(([, low, high]) => air >= low && air <= high).sort((a, b) => (a[2] - a[1]) - (b[2] - b[1]));
		const ppm = spans[0]?.[0];
		const spread = ppm === undefined ? undefined : ppm * 1e-6 * end;
		const spreadText = spread === undefined ? `its crystal's spread is not given: give its "crystal" with its "ppm" from the crystal's data sheet`
			: `\u00b1${spread >= 0.001 ? `${Number((spread * 1000).toPrecision(3))} ms` : `${Number((spread * 1e6).toPrecision(3))} \u00b5s`} over the run's ${Number(end.toPrecision(6))} s`;
		const battery = this.onBattery.report(end);
		const stopped = this.stopped.report(end);
		const note = this.note ?? (this.steps === 0 && this.startText !== undefined ? 'It made no step in the run: its oscillator did not run, or its divider was held, for the whole run.' : undefined);
		return {
			hertz, ...ppm !== undefined ? { ppm } : {}, spread: spreadText,
			...this.startText !== undefined ? { start: this.startText, end: this.text() } : {},
			steps: this.steps, ...battery ? { battery } : {}, ...stopped ? { stopped } : {},
			...this.set.length > 0 ? { alarms: this.set } : {}, ...note !== undefined ? { note } : {}
		};
	}
}
