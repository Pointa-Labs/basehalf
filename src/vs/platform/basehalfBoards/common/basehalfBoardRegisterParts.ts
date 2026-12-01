/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardChipQuantity, IBaseHalfBoardChipQuantity, IBaseHalfBoardRegisterMap, baseHalfBoardFieldValue, baseHalfBoardSettingValue } from './basehalfBoardRegisterMap.js';

/**
 * A part of registers on the I2C or the SPI bus while a board runs
 * (docs/specs/board-running.md, "A part of registers" and "A sensor chip",
 * D207): its registers, which the bus writes and reads byte by byte, and for
 * a sensor chip its readings of the quantities the world or the request
 * gives it, made at its rate through its filter, its noise, its range, and
 * its scale, as its fields set them, and written into its outputs. The
 * runner tells it each transfer with its time; nothing here knows the
 * circuit.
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
	readonly left: boolean;
	readonly on: boolean;
}

/** How long the quantities a world gave are kept, beyond the longest delay a reading looks back: a second. */
const KEPT = 1;
/** The most readings a second a quantity makes. */
const RATE_MOST = 1e6;

export class BaseHalfBoardRegisterPart {
	/** What the registers hold after a reset. */
	private readonly resetHolds = new Uint8Array(256);
	/** What the bus reads and writes: the part's own registers. */
	private readonly holds = new Uint8Array(256);
	/** What the bus reads of the outputs: the part's own copied at the start of each transfer, while the bus was idle. */
	private readonly facing = new Uint8Array(256);
	private readonly outputs = new Set<number>();
	/** Each register's byte at the start of the run, by which the report says what changed. */
	private readonly start: Uint8Array;
	private pointer = 0;
	/** Whether the next byte is the first of a transfer: the register on I2C, the command on SPI. */
	private first = false;
	/** Whether the transfer that goes on reads, and whether its register goes on by one after each byte. */
	private reads = false;
	private onward = true;
	private transfers = 0;
	private writes = 0;
	private readonly written: { readonly at: number; readonly register: number; readonly bytes: Bytes }[] = [];
	private writing: { readonly at: number; readonly register: number; readonly bytes: Bytes } | undefined;
	private at = 0;
	private powered = false;
	private readyAt = 0;
	private readonly quantities: IQuantity[] = [];
	/** The settings of each quantity, worked out again after the registers change. */
	private settings: (ISettings | undefined)[] = [];
	/** The quantities a world gave, each with its time, by the quantity. */
	private readonly given = new Map<BaseHalfBoardChipQuantity, { at: number; values: readonly number[] }[]>();
	/** The address it last answered at, where a pin sets it. */
	private lastAddress: number | undefined;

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
		} = {}
	) {
		for (const [register, value] of holds) {
			this.resetHolds[register] = value;
		}
		this.holds.set(this.resetHolds);
		this.start = this.resetHolds.slice();
		for (const [name, quantity] of map?.senses ?? []) {
			for (const output of quantity.outputs) {
				for (let index = 0; index < quantity.bytes; index++) {
					this.outputs.add(output.register + index);
				}
			}
			this.quantities.push({
				name, quantity, next: Infinity, last: undefined, filtered: undefined, readings: 0, measuring: false,
				random: quantity.outputs.map(output => sequence(seedOf(`${this.name}.${name}.${output.axis}`)))
			});
		}
	}

	/** Whether it is a sensor chip. */
	get senses(): readonly BaseHalfBoardChipQuantity[] {
		return this.quantities.map(quantity => quantity.name);
	}

	/** How many values a quantity has: three for one of three axes. */
	axesOf(quantity: BaseHalfBoardChipQuantity): number {
		return this.map?.senses.get(quantity)?.outputs.length ?? 0;
	}

	/** Whether it answers at a time: it has power and its start-up time has passed (D207). */
	answers(at: number): boolean {
		return this.powered && at >= this.readyAt - 1e-12;
	}

	/** The fastest clock of its bus it takes, a rating, where it gives one. */
	get hertz(): number | undefined {
		return this.map?.hertz;
	}

	// --- power

	/** Its power came: its registers as after a reset, its outputs 0, and its readings from now on. */
	powerUp(at: number): void {
		this.powered = true;
		this.readyAt = at + (this.map?.ready ?? 0);
		this.reset(at);
	}

	powerDown(at: number): void {
		this.catchUp(at);
		this.powered = false;
		for (const quantity of this.quantities) {
			quantity.next = Infinity;
			quantity.measuring = false;
		}
	}

	private reset(at: number): void {
		this.holds.set(this.resetHolds);
		this.facing.fill(0);
		this.pointer = 0;
		this.settings = [];
		for (const quantity of this.quantities) {
			quantity.next = Infinity;
			quantity.last = undefined;
			quantity.filtered = undefined;
			quantity.measuring = false;
		}
		this.measure(at);
	}

	/** After the registers changed: each quantity measures from a period after its `on` became 1, and stops while it is 0. */
	private measure(at: number): void {
		this.settings = [];
		this.quantities.forEach((quantity, index) => {
			const settings = this.settingsOf(index);
			// A rate beyond a million readings a second is no data sheet's: such a quantity is taken as not measuring.
			const on = this.powered && settings.on && settings.rate > 0 && settings.rate <= RATE_MOST;
			if (on && !quantity.measuring) {
				quantity.next = at + 1 / settings.rate;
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
			const value = (setting: Parameters<typeof baseHalfBoardSettingValue>[2] | undefined, otherwise: number) => setting === undefined ? otherwise : baseHalfBoardSettingValue(this.map!, this.holds, setting);
			const bandwidth = value(quantity.bandwidth, NaN);
			const range = value(quantity.range, NaN);
			settings = {
				scale: value(quantity.scale, 1), zero: value(quantity.zero, 0), range: range > 0 ? range : undefined,
				rate: value(quantity.rate, 0), bandwidth: bandwidth > 0 ? bandwidth : undefined, delay: Math.max(0, value(quantity.delay, 0) || 0),
				bits: Math.min(quantity.bytes * 8, Math.max(1, Math.round(value(quantity.bits, quantity.bytes * 8)))),
				left: value(quantity.left, 0) === 1, on: value(quantity.on, 1) !== 0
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

	/** Makes the readings that fall at or before a time. */
	catchUp(at: number): void {
		this.quantities.forEach((quantity, index) => {
			while (quantity.next <= at + 1e-12) {
				const settings = this.settingsOf(index);
				this.reading(quantity, settings, quantity.next);
				quantity.next += 1 / settings.rate;
			}
		});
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
			// In its bytes: at their lowest bits with its sign carried up, or at their highest.
			const width = bytes * 8;
			const word = ((settings.left ? count * 2 ** (width - bits) : count) % 2 ** width + 2 ** width) % 2 ** width;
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

	/** A transfer begins at a time, as an I2C address that is its or the fall of its SPI select: the outputs the bus reads are the readings as they are now. */
	begin(at: number, read = false): void {
		this.catchUp(at);
		this.transfers++;
		for (const register of this.outputs) {
			this.facing[register] = this.holds[register];
		}
		this.first = true;
		this.reads = read;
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
			return;
		}
		this.store(byte);
	}

	/** A byte read over I2C: the register at the pointer. */
	read(): number {
		const value = this.valueAt(this.pointer);
		if (this.onward) {
			this.pointer = (this.pointer + 1) & 0xff;
		}
		return value;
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
			return undefined;
		}
		if (this.reads) {
			const value = this.valueAt(this.pointer);
			if (this.onward) {
				this.pointer = (this.pointer + 1) & 0xff;
			}
			return value;
		}
		this.store(byte);
		return undefined;
	}

	private valueAt(register: number): number {
		return this.outputs.has(register) ? this.facing[register] : this.holds[register];
	}

	/** A byte written to the register at the pointer, which goes on as the transfer asked; one the bus only reads keeps nothing. */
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
		if (this.onward) {
			this.pointer = (this.pointer + 1) & 0xff;
		}
		if (this.map?.only.has(register) || this.outputs.has(register)) {
			return;
		}
		if (this.holds[register] === byte) {
			return;
		}
		this.holds[register] = byte;
		const resets = this.map?.resets;
		if (resets !== undefined && baseHalfBoardFieldValue(this.map!, this.holds, resets) === 1) {
			this.reset(this.at);
			return;
		}
		this.measure(this.at);
	}

	// --- the report

	report(bus: { readonly address?: number; readonly select?: string }, end: number): IBaseHalfBoardRunDevice {
		this.catchUp(end);
		const changed: Record<string, number> = {};
		for (let register = 0; register < 256; register++) {
			if (!this.outputs.has(register) && this.holds[register] !== this.start[register]) {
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
			...note !== undefined ? { note } : {}
		};
	}
}
