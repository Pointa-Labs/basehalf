/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardRegisterCount, IBaseHalfBoardRunClock } from './basehalfBoardRegisterCount.js';
import { BASEHALF_BOARD_BATTERY_NAME, BaseHalfBoardChipQuantity, BaseHalfBoardSetting, IBaseHalfBoardChipQuantity, IBaseHalfBoardRegisterMap, baseHalfBoardBitsOf, baseHalfBoardFieldValue, baseHalfBoardRegisterWidth, baseHalfBoardSettingValue, baseHalfBoardWithBits } from './basehalfBoardRegisterMap.js';

/**
 * A part of registers on the I2C or the SPI bus while a board runs
 * (docs/specs/board-running.md, "A part of registers" and "A sensor chip",
 * D207): its registers, which the bus writes and reads byte by byte, each as
 * wide as its data sheet says, with its pointer that stays, goes on, or
 * wraps after a register (D213); for a sensor chip its readings of the
 * quantities the world or the request gives it, made at its rate through its
 * filter, its noise, its range, and its scale, as its fields set them, and
 * written into its outputs; and for a part that keeps time its count, on its
 * supply or its battery, and the pins it drives ("A part that keeps time",
 * D213, basehalfBoardRegisterCount.ts). The runner tells it each transfer
 * with its time and its power; nothing here knows the circuit.
 */

/** The most entries a list of the report has, and the most bytes of one entry. */
const MOST = 200;

/** A write to a part on a bus: the register it began at, and the bytes written from there on. */
export interface IBaseHalfBoardRegisterWrite {
	readonly at: number;
	readonly register: number;
	/** The bytes, the first 200 of them. */
	readonly bytes: readonly number[];
	readonly length?: number;
}

/** What a quantity of a sensor chip ended at, and how many readings it made. */
export interface IBaseHalfBoardRunSensed {
	readonly scale: number;
	readonly range?: number;
	readonly rate: number;
	readonly bandwidth?: number;
	readonly delay?: number;
	/** The deviation of its noise at its bandwidth, in its unit: of each axis where they differ. */
	readonly noise?: number | Readonly<Record<string, number>>;
	readonly readings: number;
}

/** What a part on a bus did in a run. */
export interface IBaseHalfBoardRunDevice {
	/** On I2C: its address, the one it last answered at where a pin sets it. */
	readonly address?: number;
	/** How many transfers addressed it, on I2C. */
	readonly addressed?: number;
	/** On SPI: its select pin, as `U4.CS`, and how many transfers selected it. */
	readonly select?: string;
	readonly selected?: number;
	/** How many transfers wrote to a register, and the first of those. */
	readonly writes: number;
	readonly written: readonly IBaseHalfBoardRegisterWrite[];
	/** What its registers hold at the end, where that differs from the start, but its outputs'. */
	readonly registers?: Readonly<Record<string, number>>;
	/** A sensor chip's quantities: the settings each ended at and how many readings it made (D207). */
	readonly senses?: Readonly<Record<string, IBaseHalfBoardRunSensed>>;
	/** What a part that keeps time counted (D213). */
	readonly clock?: IBaseHalfBoardRunClock;
	/** The fields whose behaviour the run does not run that firmware wrote, each the first time (D213). */
	readonly notRun?: readonly { readonly field: string; readonly at: number; readonly says: string }[];
	/** Why it is never addressed, where that is no fault of the board; or why a sensor chip made no reading. */
	readonly note?: string;
}

/** Where the quantities of a sensor chip come from, at a time: a value for each axis of its outputs in their order, or nothing for none given. */
export type BaseHalfBoardQuantityAt = (quantity: BaseHalfBoardChipQuantity, at: number) => readonly number[] | undefined;

/** A list of bytes that keeps its first 200 and counts them all. */
class Bytes {
	readonly first: number[] = [];
	length = 0;

	add(byte: number): void {
		this.length++;
		if (this.first.length < MOST) {
			this.first.push(byte);
		}
	}

	get more(): { readonly length?: number } {
		return this.length > this.first.length ? { length: this.length } : {};
	}
}

/** A sequence of numbers from a seed, the same for the same seed: Mulberry32, as a sense of the world draws its noise. */
function sequence(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6D2B79F5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** A seed from a text: FNV-1a. */
function seedOf(text: string): number {
	let hash = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) {
		hash ^= text.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193);
	}
	return hash >>> 0;
}

/** A quantity's state while the part runs. */
interface IQuantity {
	readonly name: BaseHalfBoardChipQuantity;
	readonly quantity: IBaseHalfBoardChipQuantity;
	/** When its next reading is made, Infinity while it does not measure. */
	next: number;
	/** When its last reading was made, for the step of its filter. */
	last: number | undefined;
	/** What its filter holds, of each axis. */
	filtered: number[] | undefined;
	readings: number;
	readonly random: (() => number)[];
	/** Whether it measures now, by its `on`. */
	measuring: boolean;
}

/** The settings of a quantity worked out from the registers. */
interface ISettings {
	readonly scale: number;
	readonly zero: number;
	readonly range: number | undefined;
	readonly rate: number;
	readonly bandwidth: number | undefined;
	readonly delay: number;
	readonly bits: number;
	/** Where the lowest bit of its count stands in its bytes (D213). */
	readonly shift: number;
	/** The time from its power or its `on` to its first reading (D213). */
	readonly first: number;
	readonly on: boolean;
}

/** How long the quantities a world gave are kept, beyond the longest delay a reading looks back: a second. */
const KEPT = 1;
/** The most readings a second a quantity makes. */
const RATE_MOST = 1e6;

/** Where a part of registers runs from: nothing, its supply, or its battery (D213). */
export type BaseHalfBoardRegisterPower = 'none' | 'supply' | 'battery';

export class BaseHalfBoardRegisterPart {
	/** What the registers hold after a reset, each a whole number of its width. */
	private readonly resetHolds: number[] = new Array(256).fill(0);
	/** What the bus reads and writes: the part's own registers. */
	private readonly holds: number[] = new Array(256).fill(0);
	/** What the bus reads of its outputs and its count: the part's own copied at the start of each transfer, while the bus was idle. */
	private readonly facing: number[] = new Array(256).fill(0);
	/** The registers of a sensor chip's outputs, which the bus only reads. */
	private readonly outputs = new Set<number>();
	/** The registers the bus reads as they were at the start of the transfer: the outputs, and the registers of a count (D213). */
	private readonly buffered = new Set<number>();
	/** Each register's value at the start of the run, by which the report says what changed. */
	private readonly start: number[];
	private pointer = 0;
	/** The byte of the register at the pointer that the bus moves next (D213). */
	private index = 0;
	/** Whether the next byte is the first of a transfer: the register on I2C, the command on SPI. */
	private first = false;
	/** Whether the transfer that goes on reads, and whether its pointer goes on after each register. */
	private reads = false;
	private onward = true;
	private transfers = 0;
	private writes = 0;
	private readonly written: { readonly at: number; readonly register: number; readonly bytes: Bytes }[] = [];
	private writing: { readonly at: number; readonly register: number; readonly bytes: Bytes } | undefined;
	private at = 0;
	/** Where it runs from now (D213): it has power from its supply or from its battery. */
	private power: BaseHalfBoardRegisterPower = 'none';
	private readyAt = 0;
	private readonly quantities: IQuantity[] = [];
	/** The settings of each quantity, worked out again after the registers change. */
	private settings: (ISettings | undefined)[] = [];
	/** The quantities a world gave, each with its time, by the quantity. */
	private readonly given = new Map<BaseHalfBoardChipQuantity, { at: number; values: readonly number[] }[]>();
	/** The address it last answered at, where a pin sets it. */
	private lastAddress: number | undefined;
	/** The fields with what a write does to them, by their registers (D213). */
	private readonly rules = new Map<number, { readonly low: number; readonly count: number; readonly only: 'read' | 'clear' }[]>();
	/** The fields and registers whose behaviour the run does not run, by their registers, and those firmware wrote (D213). */
	private readonly notRunOf = new Map<number, { readonly name: string; readonly low: number; readonly count: number }[]>();
	private readonly notRunSaid: { readonly field: string; readonly at: number; readonly says: string }[] = [];
	/** The count of a part that keeps time (D213). */
	private readonly count: BaseHalfBoardRegisterCount | undefined;
	/** Whether the time given for the run's start was taken. */
	private timeTaken = false;

	/**
	 * @param holds What each register holds after a reset, by its number.
	 * @param quantityAt The request's quantities over time, and a sensor's temperature, where they are given: what a world gives with `set` comes before them.
	 */
	constructor(
		readonly name: string,
		private readonly map: IBaseHalfBoardRegisterMap | undefined,
		holds: ReadonlyMap<number, number>,
		private readonly options: {
			/** On SPI: the bit of the first byte that is 1 for a read. */
			readonly read?: number;
			readonly quantityAt?: BaseHalfBoardQuantityAt;
			/** Why it is never addressed, where that is no fault of the board. */
			readonly note?: string;
			/** The date and time a part that keeps time holds at the run's start (D213). */
			readonly time?: string;
			/** The pins it drives whose waves nothing reads: they make no edges (D213). */
			readonly quiet?: ReadonlySet<string>;
		} = {}
	) {
		for (const [register, value] of holds) {
			this.resetHolds[register] = value;
		}
		for (let register = 0; register < 256; register++) {
			this.holds[register] = this.resetHolds[register];
		}
		this.start = this.resetHolds.slice();
		for (const [name, quantity] of map?.senses ?? []) {
			for (const output of quantity.outputs) {
				for (let index = 0; index < (quantity.wide ? 1 : quantity.bytes); index++) {
					this.outputs.add(output.register + index);
					this.buffered.add(output.register + index);
				}
			}
			this.quantities.push({
				name, quantity, next: Infinity, last: undefined, filtered: undefined, readings: 0, measuring: false,
				random: quantity.outputs.map(output => sequence(seedOf(`${this.name}.${name}.${output.axis}`)))
			});
		}
		for (const [, field] of map?.fields ?? []) {
			if (field.only) {
				this.rules.set(field.register, [...this.rules.get(field.register) ?? [], { low: field.low, count: field.high - field.low + 1, only: field.only }]);
			}
		}
		for (const name of map?.notRun ?? []) {
			const field = map!.fields.get(name);
			const register = field?.register ?? map!.names.get(name)!;
			const low = field?.low ?? 0, count = field ? field.high - field.low + 1 : 8 * baseHalfBoardRegisterWidth(map, register);
			this.notRunOf.set(register, [...this.notRunOf.get(register) ?? [], { name, low, count }]);
		}
		if (map?.counts) {
			const registerOf = (name: string) => map.fields.get(name)?.register ?? map.names.get(name);
			this.count = new BaseHalfBoardRegisterCount(map.counts, map.crystal, map.alarms ?? [], {
				value: name => this.value(name),
				set: (name, value) => {
					const field = map.fields.get(name);
					const register = field?.register ?? map.names.get(name)!;
					this.holds[register] = field ? baseHalfBoardWithBits(this.holds[register], field.low, field.high - field.low + 1, value) : value;
				},
				setting: setting => this.setting(setting)
			});
			for (const register of BaseHalfBoardRegisterCount.registersOf(map.counts, registerOf)) {
				this.buffered.add(register);
			}
		}
	}

	/** The value of a field or a register by its name, as the part holds it. */
	private value(name: string): number {
		return name === BASEHALF_BOARD_BATTERY_NAME ? (this.power === 'battery' ? 1 : 0) : baseHalfBoardFieldValue(this.map!, this.holds, name) ?? 0;
	}

	/** A setting worked out from the registers as they hold now, with `battery` 1 while it runs from its battery (D213). */
	private setting(setting: BaseHalfBoardSetting): number {
		return baseHalfBoardSettingValue(this.map!, this.holds, setting, this.map?.battery ? (this.power === 'battery' ? 1 : 0) : undefined);
	}

	/** Whether it is a sensor chip. */
	get senses(): readonly BaseHalfBoardChipQuantity[] {
		return this.quantities.map(quantity => quantity.name);
	}

	/** How many values a quantity has: three for one of three axes. */
	axesOf(quantity: BaseHalfBoardChipQuantity): number {
		return this.map?.senses.get(quantity)?.outputs.length ?? 0;
	}

	/** Whether it answers at a time: it has power, from its battery where it answers on it, and its start-up time has passed (D207, D213). */
	answers(at: number): boolean {
		return (this.power === 'supply' || (this.power === 'battery' && this.map?.battery?.answers === true)) && at >= this.readyAt - 1e-12;
	}

	/** The fastest clock of its bus it takes, a rating, where it gives one. */
	get hertz(): number | undefined {
		return this.map?.hertz;
	}

	/** Whether it keeps time (D213). */
	get keepsTime(): boolean {
		return this.count !== undefined;
	}

	// --- power

	/**
	 * Its power came where it had none, from its supply or its battery: its
	 * registers as after a reset, its outputs 0, its readings from now on,
	 * and a count from its reset, or from the time given for the run's start
	 * where its power is there at the start (D213).
	 */
	powerUp(at: number, from: Exclude<BaseHalfBoardRegisterPower, 'none'> = 'supply'): void {
		this.power = from;
		this.readyAt = at + (this.map?.ready ?? 0);
		this.reset(at);
		const time = this.options.time;
		const set = time !== undefined && !this.timeTaken && at === 0;
		if (time !== undefined && !this.timeTaken && !set) {
			this.count?.lost(time);
		}
		this.timeTaken = true;
		if (set) {
			this.count?.setTime(time);
		} else if (at === 0) {
			this.count?.began();
		}
		this.count?.powerUp(at, from, set);
	}

	/** It goes from its supply to its battery or back: no power-down, so what it holds and counts goes on (D213). */
	powerSwitch(at: number, from: Exclude<BaseHalfBoardRegisterPower, 'none'>): void {
		this.catchUp(at);
		this.power = from;
		this.count?.switchTo(at, from);
	}

	powerDown(at: number): void {
		this.catchUp(at);
		this.power = 'none';
		this.count?.powerDown(at);
		for (const quantity of this.quantities) {
			quantity.next = Infinity;
			quantity.measuring = false;
		}
	}

	/** Where it runs from now. */
	get powered(): BaseHalfBoardRegisterPower {
		return this.power;
	}

	private reset(at: number): void {
		for (let register = 0; register < 256; register++) {
			this.holds[register] = this.resetHolds[register];
			this.facing[register] = 0;
		}
		this.pointer = 0;
		this.index = 0;
		this.settings = [];
		for (const quantity of this.quantities) {
			quantity.next = Infinity;
			quantity.last = undefined;
			quantity.filtered = undefined;
			quantity.measuring = false;
		}
		this.measure(at);
	}

	/** After the registers changed: each quantity measures from its `first` after its `on` became 1, and stops while it is 0. */
	private measure(at: number): void {
		this.settings = [];
		this.quantities.forEach((quantity, index) => {
			const settings = this.settingsOf(index);
			// A rate beyond a million readings a second is no data sheet's: such a quantity is taken as not measuring.
			const on = this.power !== 'none' && settings.on && settings.rate > 0 && settings.rate <= RATE_MOST;
			if (on && !quantity.measuring) {
				quantity.next = at + settings.first;
				quantity.last = undefined;
				quantity.filtered = undefined;
			} else if (!on) {
				quantity.next = Infinity;
			}
			quantity.measuring = on;
		});
	}

	private settingsOf(index: number): ISettings {
		let settings = this.settings[index];
		if (!settings) {
			const quantity = this.quantities[index].quantity;
			const value = (setting: BaseHalfBoardSetting | undefined, otherwise: number) => setting === undefined ? otherwise : this.setting(setting);
			const bandwidth = value(quantity.bandwidth, NaN);
			const range = value(quantity.range, NaN);
			const width = quantity.bytes * 8;
			const bits = Math.min(width, Math.max(1, Math.round(value(quantity.bits, width))));
			const left = value(quantity.left, 0) === 1;
			const shift = Math.min(width - bits, Math.max(0, Math.round(value(quantity.shift, left ? width - bits : 0)))) || 0;
			const rate = value(quantity.rate, 0);
			const first = value(quantity.first, NaN);
			settings = {
				scale: value(quantity.scale, 1), zero: value(quantity.zero, 0), range: range > 0 ? range : undefined,
				rate, bandwidth: bandwidth > 0 ? bandwidth : undefined, delay: Math.max(0, value(quantity.delay, 0) || 0),
				bits, shift, first: first > 0 ? first : 1 / rate, on: value(quantity.on, 1) !== 0
			};
			this.settings[index] = settings;
		}
		return settings;
	}

	// --- the quantities

	/** A world gives a quantity from a time on (docs/specs/world-running.md, "Senses"): the readings before it take what it gave before. */
	set(quantity: BaseHalfBoardChipQuantity, values: readonly number[], at: number): void {
		this.catchUp(at);
		let list = this.given.get(quantity);
		if (!list) {
			list = [];
			this.given.set(quantity, list);
		}
		list.push({ at, values });
		// What lies before the longest delay a reading looks back, but the last of it, is no longer read.
		let drop = 0;
		while (drop + 1 < list.length && list[drop + 1].at < at - KEPT) {
			drop++;
		}
		if (drop > 0) {
			list.splice(0, drop);
		}
	}

	private quantityAt(quantity: BaseHalfBoardChipQuantity, at: number): readonly number[] | undefined {
		const list = this.given.get(quantity);
		if (list && list.length > 0) {
			// The last value given at or before the time; before the first, the first, as it read so before the run.
			let low = 0, high = list.length - 1;
			while (low < high) {
				const middle = (low + high + 1) >> 1;
				if (list[middle].at <= at + 1e-12) {
					low = middle;
				} else {
					high = middle - 1;
				}
			}
			return list[low].values;
		}
		return this.options.quantityAt?.(quantity, at);
	}

	/** Makes the readings and the steps of its count that fall at or before a time. */
	catchUp(at: number): void {
		this.quantities.forEach((quantity, index) => {
			while (quantity.next <= at + 1e-12) {
				const settings = this.settingsOf(index);
				this.reading(quantity, settings, quantity.next);
				quantity.next += 1 / settings.rate;
			}
		});
		this.count?.catchUp(at);
	}

	/** A reading at a time (D207): the quantity through the filter, with its bias and noise, in its range, scaled, rounded, within its bits, into its outputs. */
	private reading(quantity: IQuantity, settings: ISettings, at: number): void {
		const { outputs, bytes, order, signed } = quantity.quantity;
		// The low-pass at its bandwidth, and what its delay is beyond the low-pass's own before it.
		const own = settings.bandwidth ? 1 / (2 * Math.PI * settings.bandwidth) : 0;
		const looked = this.quantityAt(quantity.name, Math.max(0, at - Math.max(0, settings.delay - own)));
		const step = quantity.last === undefined ? Infinity : at - quantity.last;
		const share = settings.bandwidth ? 1 - Math.exp(-2 * Math.PI * settings.bandwidth * step) : 1;
		const deviation = (axis: string) => {
			const noise = quantity.quantity.noise;
			const density = typeof noise === 'number' ? noise : noise?.get(axis) ?? 0;
			return density * Math.sqrt(settings.bandwidth ?? settings.rate / 2);
		};
		const filtered = quantity.filtered ?? [];
		outputs.forEach((output, axis) => {
			const value = looked?.[axis] ?? (quantity.name === 'temperature' ? 25 : 0);
			const before = quantity.filtered?.[axis];
			filtered[axis] = before === undefined || !Number.isFinite(share) ? value : before + share * (value - before);
			const bias = quantity.quantity.bias;
			let reading = filtered[axis] + (typeof bias === 'number' ? bias : bias?.get(output.axis) ?? 0);
			const sigma = deviation(output.axis);
			if (sigma > 0) {
				const random = quantity.random[axis];
				const u = Math.max(random(), 1e-12), v = random();
				reading += sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
			}
			if (settings.range !== undefined) {
				reading = Math.min(settings.range, Math.max(-settings.range, reading));
			}
			const bits = settings.bits;
			const least = signed ? -(2 ** (bits - 1)) : 0, most = signed ? 2 ** (bits - 1) - 1 : 2 ** bits - 1;
			const count = Math.min(most, Math.max(least, Math.round((reading - settings.zero) * settings.scale))) || 0;
			// In its bytes: from its bit `shift` on, its sign carried up (D213).
			const width = bytes * 8;
			const word = ((count * 2 ** settings.shift) % 2 ** width + 2 ** width) % 2 ** width;
			if (quantity.quantity.wide) {
				// An output that is one register as wide as it holds the count as its value (D213).
				this.holds[output.register] = word;
				return;
			}
			for (let index = 0; index < bytes; index++) {
				const shift = order === 'big' ? (bytes - 1 - index) * 8 : index * 8;
				this.holds[output.register + index] = Math.floor(word / 2 ** shift) & 0xff;
			}
		});
		quantity.filtered = filtered;
		quantity.last = at;
		quantity.readings++;
	}

	// --- the bus

	/** The address it answers at now, where a pin sets it, as the runner found it; kept for the report. */
	answered(address: number): void {
		this.lastAddress = address;
	}

	/**
	 * A transfer begins at a time, as an I2C address that is its or the fall of
	 * its SPI select: the outputs and the count the bus reads are as they are
	 * now, and the pointer is at the first byte of its register (D213).
	 */
	begin(at: number, read = false): void {
		this.catchUp(at);
		this.transfers++;
		for (const register of this.buffered) {
			this.facing[register] = this.holds[register];
		}
		this.first = true;
		this.reads = read;
		this.index = 0;
		// Whether the pointer goes on is the last register byte's, which a read after it keeps (D207).
		this.writing = undefined;
		this.at = at;
	}

	/** A byte written over I2C: the first sets the pointer, and the others are written from there. */
	write(byte: number): void {
		if (this.first) {
			this.first = false;
			const multiple = this.map?.multiple;
			this.onward = multiple === undefined || ((byte >> multiple) & 1) === 1;
			this.pointer = multiple === undefined ? byte : byte & ~(1 << multiple) & 0xff;
			this.index = 0;
			return;
		}
		this.store(byte);
	}

	/** A byte read over I2C: the next byte of the register at the pointer. */
	read(): number {
		return this.next();
	}

	/**
	 * A byte over SPI while the part is selected: the first is its command,
	 * the read bit, the multiple bit, and the register; each after it is
	 * written to, or answered from, the register (D207). Answers the byte it
	 * sends, or nothing where it sends none.
	 */
	transfer(byte: number): number | undefined {
		if (this.first) {
			this.first = false;
			const readBit = this.options.read ?? 7;
			const multiple = this.map?.multiple;
			this.reads = ((byte >> readBit) & 1) === 1;
			this.onward = multiple === undefined || ((byte >> multiple) & 1) === 1;
			const lowest = Math.min(readBit, multiple ?? 8);
			this.pointer = byte & ((1 << lowest) - 1);
			this.index = 0;
			return undefined;
		}
		if (this.reads) {
			return this.next();
		}
		this.store(byte);
		return undefined;
	}

	/** Where the byte the bus moves next stands in the register at the pointer, by its order: its shift in bits (D213). */
	private shiftOf(register: number): number {
		const width = baseHalfBoardRegisterWidth(this.map, register);
		return 8 * (this.map?.little?.has(register) ? this.index : width - 1 - this.index);
	}

	/** The byte of the register at the pointer that the bus reads next, from the copy taken at the transfer's start for its outputs and its count. */
	private next(): number {
		const register = this.pointer;
		const value = this.buffered.has(register) ? this.facing[register] : this.holds[register];
		const byte = baseHalfBoardBitsOf(value, this.shiftOf(register), 8);
		this.goOn();
		return byte;
	}

	/** After a byte the pointer goes to the register's next byte, and after its last does what the part's `pointer` says (D213). */
	private goOn(): void {
		this.index++;
		if (this.index < baseHalfBoardRegisterWidth(this.map, this.pointer)) {
			return;
		}
		this.index = 0;
		const pointer = this.map?.pointer ?? 'next';
		if (!this.onward || pointer === 'stays') {
			return;
		}
		this.pointer = pointer === 'wraps' && this.pointer >= (this.map?.last ?? 0xff) ? 0 : (this.pointer + 1) & 0xff;
	}

	/**
	 * A byte written into the register at the pointer, in its place by the
	 * register's order, as it comes (D213); one the bus only reads keeps
	 * nothing, and a field that a write leaves or only clears keeps what its
	 * data sheet says. A write of a register that restarts a count's divider
	 * restarts it, whatever it writes.
	 */
	private store(byte: number): void {
		if (!this.writing) {
			this.writing = { at: this.at, register: this.pointer, bytes: new Bytes() };
			this.writes++;
			if (this.written.length < MOST) {
				this.written.push(this.writing);
			}
		}
		this.writing.bytes.add(byte);
		const register = this.pointer;
		const shift = this.shiftOf(register);
		this.goOn();
		if (this.map?.only.has(register) || this.outputs.has(register)) {
			return;
		}
		const old = this.holds[register];
		let value = baseHalfBoardWithBits(old, shift, 8, byte);
		for (const rule of this.rules.get(register) ?? []) {
			const before = baseHalfBoardBitsOf(old, rule.low, rule.count);
			const written = baseHalfBoardBitsOf(value, rule.low, rule.count);
			// A flag that only clears keeps each bit a write leaves at 1, and takes each it writes 0: what was and what is written.
			let kept = 0;
			for (let bit = 0; bit < rule.count; bit++) {
				const was = Math.floor(before / 2 ** bit) % 2, is = Math.floor(written / 2 ** bit) % 2;
				kept += (rule.only === 'read' ? was : was & is) * 2 ** bit;
			}
			value = baseHalfBoardWithBits(value, rule.low, rule.count, kept);
		}
		// A field the run does not run that a write makes other than 0 is said, once (D213).
		for (const field of this.notRunOf.get(register) ?? []) {
			if (baseHalfBoardBitsOf(value, field.low, field.count) !== 0 && !this.notRunSaid.some(said => said.field === field.name) && this.notRunSaid.length < MOST) {
				this.notRunSaid.push({ field: field.name, at: this.at, says: `"${field.name}" was written ${baseHalfBoardBitsOf(value, field.low, field.count)}, and what it does is not run: it keeps what is written and changes no reading or output of the part, so a firmware that waits for it to change waits for good.` });
			}
		}
		if (value === old) {
			if (register === this.map?.counts?.restarts) {
				this.count?.restart(this.at);
			}
			return;
		}
		this.holds[register] = value;
		const resets = this.map?.resets;
		if (resets !== undefined && baseHalfBoardFieldValue(this.map!, this.holds, resets) === 1) {
			this.reset(this.at);
			return;
		}
		if (this.count) {
			this.count.evaluate(this.at);
			if (register === this.map?.counts?.restarts) {
				this.count.restart(this.at);
			}
		}
		this.measure(this.at);
	}

	// --- its outputs

	/** The pins it drives (D213). */
	get outputPins(): readonly string[] {
		return [...this.map?.outputs?.keys() ?? []];
	}

	/** The frequency of an output's wave at the time, where it carries one: its oscillator runs and its `on` is not 0. */
	private waveOf(pin: string): number | undefined {
		const output = this.map?.outputs?.get(pin);
		if (!output?.wave || this.power === 'none' || !this.count?.runs || (output.on !== undefined && this.setting(output.on) === 0)) {
			return undefined;
		}
		const hertz = this.setting(output.wave) * (this.map?.crystal?.hertz ?? 32768) / 32768;
		return hertz > 0 && Number.isFinite(hertz) ? hertz : undefined;
	}

	/**
	 * What each pin it drives does at a time, after its readings and its count
	 * caught up to it (D213): low, or let go, which it is wherever it is
	 * missing. A pin whose wave nothing reads is let go while it waves.
	 */
	outputsAt(at: number): ReadonlyMap<string, 'low'> {
		this.catchUp(at);
		const low = new Map<string, 'low'>();
		if (this.power === 'none') {
			return low;
		}
		for (const [pin, output] of this.map?.outputs ?? []) {
			const hertz = this.waveOf(pin);
			if (hertz !== undefined) {
				if (!this.options.quiet?.has(pin) && this.count!.waveLow(at, hertz, output.steps)) {
					low.set(pin, 'low');
				}
			} else if (output.low !== undefined && this.setting(output.low) !== 0) {
				low.set(pin, 'low');
			}
		}
		return low;
	}

	/** When what a pin it drives does may change next after a time: an edge of a wave, or a step of its count. */
	nextChange(after: number): number {
		if (!this.map?.outputs || this.power === 'none') {
			return Infinity;
		}
		let next = this.count?.next ?? Infinity;
		for (const pin of this.map.outputs.keys()) {
			const hertz = this.options.quiet?.has(pin) ? undefined : this.waveOf(pin);
			if (hertz !== undefined) {
				next = Math.min(next, this.count!.waveEdge(after, hertz));
			}
		}
		return next;
	}

	// --- the report

	/** What it did in the run, by its bus; `air` is the air at the run's start, by which its crystal's spread is said (D213). */
	report(bus: { readonly address?: number; readonly select?: string }, end: number, air = 25): IBaseHalfBoardRunDevice {
		this.catchUp(end);
		// What its registers hold at the end where it differs from the start, but its outputs and its count, which say their own.
		const changed: Record<string, number> = {};
		for (let register = 0; register < 256; register++) {
			if (!this.buffered.has(register) && this.holds[register] !== this.start[register]) {
				changed[register] = this.holds[register];
			}
		}
		const senses: Record<string, IBaseHalfBoardRunSensed> = {};
		const idle: string[] = [];
		this.quantities.forEach((quantity, index) => {
			const settings = this.settingsOf(index);
			const round = (value: number) => Number(value.toPrecision(6));
			const deviations = quantity.quantity.outputs.map(output => {
				const noise = quantity.quantity.noise;
				const density = typeof noise === 'number' ? noise : noise?.get(output.axis) ?? 0;
				return round(density * Math.sqrt(settings.bandwidth ?? settings.rate / 2));
			});
			const same = deviations.every(each => each === deviations[0]);
			senses[quantity.name] = {
				scale: round(settings.scale), ...settings.range !== undefined ? { range: round(settings.range) } : {}, rate: round(settings.rate),
				...settings.bandwidth !== undefined ? { bandwidth: round(settings.bandwidth) } : {}, ...settings.delay > 0 ? { delay: round(settings.delay) } : {},
				...quantity.quantity.noise !== undefined ? { noise: same ? deviations[0] : Object.fromEntries(quantity.quantity.outputs.map((output, axis) => [output.axis, deviations[axis]])) } : {},
				readings: quantity.readings
			};
			if (quantity.readings === 0) {
				idle.push(quantity.name);
			}
		});
		const on = this.quantities[0]?.quantity.on;
		const note = this.options.note ?? (this.quantities.length > 0 && idle.length === this.quantities.length
			? `"${this.name}" made no reading in the run${on !== undefined ? `: its "on", ${typeof on === 'string' ? on : JSON.stringify(on)}, was 0 for the whole run` : ''}, so its outputs held what they held at the start.`
			: undefined);
		return {
			...bus.address !== undefined ? { address: this.lastAddress ?? bus.address, addressed: this.transfers } : {},
			...bus.select !== undefined ? { select: bus.select, selected: this.transfers } : {},
			writes: this.writes,
			written: this.written.map(write => ({ at: write.at, register: write.register, bytes: write.bytes.first, ...write.bytes.more })),
			...Object.keys(changed).length > 0 ? { registers: changed } : {},
			...this.quantities.length > 0 ? { senses } : {},
			...this.count ? { clock: this.count.report(end, air) } : {},
			...this.notRunSaid.length > 0 ? { notRun: this.notRunSaid } : {},
			...note !== undefined ? { note } : {}
		};
	}
}
