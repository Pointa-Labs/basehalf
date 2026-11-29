/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The buses of a board that is run (docs/specs/board-running.md, "The
 * buses"), at the level of bytes: the traffic of the microcontroller's own
 * I2C and SPI hardware as it is reported, and the part on the I2C bus that
 * answers it, an address with registers. The runner gives each transfer
 * its time and says which parts can answer; nothing here knows the circuit.
 */

/** The most entries a list of the traffic has, and the most bytes of one entry; beyond it the report gives the count. */
const MOST = 200;

/** A transfer on the I2C bus, from its address to the next start or the stop. */
export interface IBaseHalfBoardI2cTransfer {
	/** When its address went out, in seconds. */
	readonly at: number;
	/** The seven bits of the address. */
	readonly address: number;
	readonly is: 'write' | 'read';
	/** Whether a part answered the address. */
	readonly acknowledged: boolean;
	/** The bytes, the first 200 of them. */
	readonly bytes: readonly number[];
	/** For each of the bytes whether it was acknowledged: by the part for a byte written, by the chip for a byte read. */
	readonly acks: readonly boolean[];
	/** How many bytes it had, where they are more than are listed. */
	readonly length?: number;
}

/** A write to a part on the I2C bus: the register it began at, and the bytes written from there on. */
export interface IBaseHalfBoardI2cWrite {
	readonly at: number;
	readonly register: number;
	/** The bytes, the first 200 of them. */
	readonly bytes: readonly number[];
	readonly length?: number;
}

/** What a part on the I2C bus did in a run. */
export interface IBaseHalfBoardRunDevice {
	readonly address: number;
	/** How many transfers addressed it. */
	readonly addressed: number;
	/** How many of them wrote to a register, and the first of those. */
	readonly writes: number;
	readonly written: readonly IBaseHalfBoardI2cWrite[];
	/** What its registers hold at the end, where that differs from the start. */
	readonly registers?: Readonly<Record<string, number>>;
	/** Why it is never addressed, where that is no fault of the board. */
	readonly note?: string;
}

/** A list of bytes that keeps its first 200 and counts them all. */
class Bytes {
	readonly first: number[] = [];
	length = 0;

	add(byte: number): boolean {
		this.length++;
		if (this.first.length < MOST) {
			this.first.push(byte);
			return true;
		}
		return false;
	}

	get more(): { readonly length?: number } {
		return this.length > this.first.length ? { length: this.length } : {};
	}
}

/** A write as the part keeps it while it goes on. */
interface IWrite {
	readonly at: number;
	readonly register: number;
	readonly bytes: Bytes;
}

/**
 * A part on the I2C bus: an address and registers of one byte. A write's
 * first byte sets its pointer, and each further byte is written to the
 * register there; a read gives the register at the pointer; the pointer
 * goes on by one after each, and from 255 to 0. A register the file does
 * not give holds 0.
 */
export class BaseHalfBoardI2cDevice {
	private readonly start = new Uint8Array(256);
	private readonly holds = new Uint8Array(256);
	private pointer = 0;
	/** Whether the next byte written sets the pointer: the first of a write. */
	private first = false;
	private addressed = 0;
	private writes = 0;
	private readonly written: IWrite[] = [];
	/** The write that bytes are being added to, of the transfer that goes on. */
	private writing: IWrite | undefined;
	private at = 0;

	constructor(readonly name: string, readonly address: number, registers: ReadonlyMap<number, number>, private readonly note?: string) {
		for (const [register, value] of registers) {
			this.start[register] = value;
			this.holds[register] = value;
		}
	}

	/** The chip addressed it, to write to it or to read from it. */
	begin(read: boolean, at: number): void {
		this.addressed++;
		this.first = !read;
		this.writing = undefined;
		this.at = at;
	}

	write(byte: number): void {
		if (this.first) {
			this.pointer = byte;
			this.first = false;
			return;
		}
		if (!this.writing) {
			this.writing = { at: this.at, register: this.pointer, bytes: new Bytes() };
			this.writes++;
			if (this.written.length < MOST) {
				this.written.push(this.writing);
			}
		}
		this.writing.bytes.add(byte);
		this.holds[this.pointer] = byte;
		this.pointer = (this.pointer + 1) & 0xff;
	}

	read(): number {
		const value = this.holds[this.pointer];
		this.pointer = (this.pointer + 1) & 0xff;
		return value;
	}

	report(): IBaseHalfBoardRunDevice {
		const changed: Record<string, number> = {};
		for (let register = 0; register < 256; register++) {
			if (this.holds[register] !== this.start[register]) {
				changed[register] = this.holds[register];
			}
		}
		return {
			address: this.address,
			addressed: this.addressed,
			writes: this.writes,
			written: this.written.map(write => ({ at: write.at, register: write.register, bytes: write.bytes.first, ...write.bytes.more })),
			...Object.keys(changed).length > 0 ? { registers: changed } : {},
			...this.note !== undefined ? { note: this.note } : {}
		};
	}
}

/** A transfer as the bus keeps it while it goes on. */
interface ITransfer {
	readonly at: number;
	readonly address: number;
	readonly read: boolean;
	readonly acknowledged: boolean;
	readonly bytes: Bytes;
	readonly acks: boolean[];
}

/**
 * The I2C bus of the microcontroller as its master: what the chip's own bus
 * hardware does on it, and the parts that answer. Two parts with one
 * address both answer: both take what is written, and what is read is what
 * both give with only the bits both have, as two parts on one line that is
 * pulled low give it.
 */
export class BaseHalfBoardI2cBus {
	private count = 0;
	private readonly transfers: ITransfer[] = [];
	private transfer: ITransfer | undefined;
	/** The parts that the transfer that goes on addressed. */
	private answering: readonly BaseHalfBoardI2cDevice[] = [];
	/** The speed of the bus's clock at the last start, in hertz. */
	private hertz = 0;

	/** @param devices The parts that can answer: those with power, on the lines of the bus. */
	constructor(private readonly devices: readonly BaseHalfBoardI2cDevice[]) { }

	/** Whether the chip's bus hardware began a transfer in this run. */
	get used(): boolean {
		return this.hertz > 0 || this.count > 0;
	}

	start(hertz: number): void {
		this.hertz = hertz;
		this.end();
	}

	/** The chip sent an address. @param carries Whether the bus carries anything now: it does not while a line of it is not held high. */
	address(address: number, read: boolean, at: number, carries: boolean): boolean {
		this.answering = carries ? this.devices.filter(device => device.address === address) : [];
		for (const device of this.answering) {
			device.begin(read, at);
		}
		this.count++;
		this.transfer = { at, address, read, acknowledged: this.answering.length > 0, bytes: new Bytes(), acks: [] };
		if (this.transfers.length < MOST) {
			this.transfers.push(this.transfer);
		}
		return this.transfer.acknowledged;
	}

	/** The chip sent a byte. Answers whether a part acknowledged it. */
	write(byte: number): boolean {
		for (const device of this.answering) {
			device.write(byte);
		}
		const acknowledged = this.answering.length > 0;
		if (this.transfer?.bytes.add(byte)) {
			this.transfer.acks.push(acknowledged);
		}
		return acknowledged;
	}

	/** The chip takes a byte, and acknowledges it or not. Answers the byte: 255 from a bus where nobody answers. */
	read(acknowledged: boolean): number {
		let byte = 0xff;
		for (const device of this.answering) {
			byte &= device.read();
		}
		if (this.transfer?.bytes.add(byte)) {
			this.transfer.acks.push(acknowledged);
		}
		return byte;
	}

	stop(): void {
		this.end();
	}

	private end(): void {
		this.transfer = undefined;
		this.answering = [];
	}

	report(): { readonly hertz: number; readonly count: number; readonly transfers: readonly IBaseHalfBoardI2cTransfer[] } {
		return {
			hertz: this.hertz,
			count: this.count,
			transfers: this.transfers.map(transfer => ({ at: transfer.at, address: transfer.address, is: transfer.read ? 'read' : 'write', acknowledged: transfer.acknowledged, bytes: transfer.bytes.first, acks: transfer.acks, ...transfer.bytes.more }))
		};
	}
}

/** An address of the I2C bus as words say it: in tens and in sixteens. */
export function baseHalfBoardI2cAddressText(address: number): string {
	return `${address} (0x${address.toString(16).padStart(2, '0')})`;
}
