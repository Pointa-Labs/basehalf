/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The buses of a board that is run (docs/specs/board-running.md, "The
 * buses"), at the level of bytes: the traffic of the microcontroller's own
 * I2C hardware as it is reported, and the parts on the bus that answer it
 * (basehalfBoardRegisterParts.ts, basehalfBoardDisplay.ts, D207). The
 * runner gives each transfer its time and says which parts are on the bus;
 * nothing here knows the circuit.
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

/**
 * A part on the I2C bus as the bus addresses it (D207): a part of registers,
 * which a part file may describe as its register map, or a display.
 */
export interface IBaseHalfBoardI2cPart {
	/** Whether it answers an address at a time: its own, while it has power and has started. */
	answers(address: number, at: number): boolean;
	/** A transfer to it begins at a time, to write to it or to read from it. */
	begin(at: number, read: boolean): void;
	write(byte: number): void;
	read(): number;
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
	private answering: readonly IBaseHalfBoardI2cPart[] = [];
	/** The speed of the bus's clock at the last start, in hertz. */
	private hertz = 0;

	/** @param parts The parts on the lines of the bus, of which those that answer an address at a time answer it. */
	constructor(private readonly parts: readonly IBaseHalfBoardI2cPart[]) { }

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
		this.answering = carries ? this.parts.filter(part => part.answers(address, at)) : [];
		for (const part of this.answering) {
			part.begin(at, read);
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
