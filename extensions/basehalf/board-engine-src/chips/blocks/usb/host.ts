/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The run's host of an RP2040's USB device (docs/specs/board-running.md, "USB", D212): the computer at the other end of the
// cable, in the time a host takes. When the device connects its pull-up the host waits for the attach to settle, resets the
// bus, gives the device its address, and reads its descriptors, a request a frame; it sets its first configuration, reads
// each HID interface's report descriptor, and opens each CDC port as a terminal does; then it polls each interrupt endpoint
// that sends to it at the power of two of frames not above its bInterval, and reads a bulk endpoint as soon as it sends.
// It tells the run what it heard, and what came in on a CDC port. It takes the place of rp2040js's host of a CDC port.

import { BASEHALF_BOARD_USB_TIMES, type BaseHalfBoardUsbHeard, baseHalfBoardUsbPollFrames, readBaseHalfBoardUsbConfiguration, readBaseHalfBoardUsbDevice, type IBaseHalfBoardUsbConfiguration } from '../../../../../../src/vs/platform/basehalfBoards/common/basehalfBoardUsb.js';
import type { IAlarm, IClock } from '../../clock/clock.js';
import type { RPUSBController } from '../usb.js';

/** Nanoseconds in a second, and the time the host takes to take a packet the device gave it or to give one, as on the bus. */
const NANOS = 1e9;
const PACKET_NANOS = 10_000;
/** The line coding a terminal opens a CDC port with: 115,200 baud, one stop bit, no parity, 8 bits (CDC PSTN 1.2 §6.3.10). */
const LINE_CODING = new Uint8Array([0x00, 0xc2, 0x01, 0x00, 0, 0, 8]);
/** DTR and RTS, as a terminal sets them. */
const DTR_RTS = 0x03;
/** The classes of interfaces the host speaks to. */
const HID = 0x03, CDC_COMMUNICATIONS = 0x02, CDC_DATA = 0x0a;

/** A control request: its setup packet, what it is called, the data it sends, and what is done with the data it gets. */
interface IRequest {
	readonly name: string;
	readonly setup: Uint8Array;
	readonly out?: Uint8Array;
	/** The time after it to wait before the next request, in nanoseconds: the device's recovery from its new address. */
	readonly after?: number;
	readonly done?: (data: Uint8Array) => void;
}

/** A setup packet (USB 2.0 Table 9-2). */
function setup(requestType: number, request: number, value: number, index: number, length: number): Uint8Array {
	return new Uint8Array([requestType, request, value & 0xff, value >> 8, index & 0xff, index >> 8, length & 0xff, length >> 8]);
}

export class BaseHalfUsbHost {
	/** Where the host is with the device: none attached, waiting, enumerating, or with its configuration set. */
	private state: 'detached' | 'waiting' | 'enumerating' | 'configured' = 'detached';
	/** The start of frame 0, the end of the bus's reset, in nanoseconds, and the frame its configuration was set in. */
	private origin = 0;
	private configuredFrame = 0;
	private readonly steps: IAlarm;
	private step: () => void = () => { };
	private readonly deadline: IAlarm;
	private readonly queue: IRequest[] = [];
	private current: { readonly request: IRequest; stage: 'in' | 'out' | 'status in' | 'status out'; readonly data: number[]; readonly length: number } | undefined;
	private packet0 = 64;
	/** What the host read of the device. */
	private device: Uint8Array = new Uint8Array(0);
	private configuration: IBaseHalfBoardUsbConfiguration | undefined;
	private configurationBytes: Uint8Array = new Uint8Array(0);
	private language = 0x0409;
	private readonly strings: { index: number; bytes: Uint8Array }[] = [];
	/** The transfers the device gave the host and the host has not taken, by endpoint; and the OUT buffers it has ready, by their size. */
	private readonly given = new Map<number, { readonly buffer: Uint8Array; readonly taken: () => void }[]>();
	private readonly ready = new Map<number, number>();
	/** The endpoints the host polls, by number: every so many frames, and of which interface; and the alarms that take them. */
	private readonly polled = new Map<number, { readonly frames: number; readonly interface: number; readonly hid: boolean; readonly alarm: IAlarm; due: boolean }>();
	/** The CDC port's bulk endpoints, once a terminal opened it, and what waits to go out on it. */
	private cdc: { readonly in: number; readonly out: number } | undefined;
	private readonly toDevice: number[] = [];
	private readonly reading: IAlarm;

	constructor(
		private readonly usb: RPUSBController,
		private readonly clock: IClock,
		private readonly heard: (heard: BaseHalfBoardUsbHeard) => void,
		private readonly serial: (bytes: Uint8Array) => void
	) {
		this.steps = clock.createAlarm(() => this.step());
		this.deadline = clock.createAlarm(() => this.refuse('no answer'));
		this.reading = clock.createAlarm(() => this.takeBulk());
		usb.onPullup = connected => connected ? this.attach() : this.detach();
		usb.onEndpointIn = (endpoint, buffer, taken) => this.gave(endpoint, buffer, taken);
		usb.onEndpointRead = (endpoint, size) => this.wants(endpoint, size);
		usb.onEndpointStall = endpoint => {
			if (endpoint === 0 && this.current) {
				this.refuse('stalled');
			}
		};
	}

	/** Whether a terminal has the CDC port open, so that what is sent to it goes out. */
	get open(): boolean {
		return this.cdc !== undefined;
	}

	/** Sends bytes to the device's CDC port: answers whether the port is open to take them. */
	send(bytes: readonly number[]): boolean {
		if (!this.cdc) {
			return false;
		}
		this.toDevice.push(...bytes);
		const size = this.ready.get(this.cdc.out);
		if (size !== undefined) {
			this.giveOut(this.cdc.out, size);
		}
		return true;
	}

	private after(nanos: number, step: () => void): void {
		this.step = step;
		this.steps.schedule(nanos);
	}

	/**
	 * The device attached: the host waits for it to settle, resets the bus, and lets it recover (USB 2.0 §7.1.7.3,
	 * §7.1.7.5). A device that lets its pull-up go before it settled is none the host met, as a host takes a connection only
	 * once it has held for its time.
	 */
	private attach(): void {
		if (this.state !== 'detached') {
			return;
		}
		this.state = 'waiting';
		this.after(BASEHALF_BOARD_USB_TIMES.settle * NANOS, () => {
			this.state = 'enumerating';
			this.heard({ is: 'attached', settled: BASEHALF_BOARD_USB_TIMES.settle });
			// The device sees the reset as it begins, and the host holds it for its time.
			this.usb.resetDevice(PACKET_NANOS);
			this.after(BASEHALF_BOARD_USB_TIMES.reset * NANOS, () => {
				this.origin = this.clock.nanos;
				this.after(BASEHALF_BOARD_USB_TIMES.recover * NANOS, () => this.enumerate());
			});
		});
	}

	private detach(): void {
		if (this.state === 'detached') {
			return;
		}
		const met = this.state !== 'waiting';
		this.state = 'detached';
		this.steps.cancel();
		this.deadline.cancel();
		this.reading.cancel();
		for (const poll of this.polled.values()) {
			poll.alarm.cancel();
		}
		this.polled.clear();
		this.given.clear();
		this.ready.clear();
		this.queue.length = 0;
		this.current = undefined;
		this.cdc = undefined;
		this.strings.length = 0;
		if (met) {
			this.heard({ is: 'detached' });
		}
	}

	/** The requests of an enumeration, a frame each, the next ones made from what the last ones read (USB 2.0 §9.1.2). */
	private enumerate(): void {
		this.state = 'enumerating';
		this.queue.push(
			{ name: 'GET_DESCRIPTOR(device) at address 0', setup: setup(0x80, 6, 0x0100, 0, 64), done: data => this.packet0 = data[7] || 64 },
			{ name: 'SET_ADDRESS', setup: setup(0x00, 5, 1, 0, 0), after: BASEHALF_BOARD_USB_TIMES.address * NANOS },
			{ name: 'GET_DESCRIPTOR(device)', setup: setup(0x80, 6, 0x0100, 0, 18), done: data => this.device = data },
			{
				name: 'GET_DESCRIPTOR(configuration)', setup: setup(0x80, 6, 0x0200, 0, 9), done: data => {
					const total = data.length >= 4 ? data[2] | (data[3] << 8) : 0;
					this.queue.unshift({ name: 'GET_DESCRIPTOR(configuration)', setup: setup(0x80, 6, 0x0200, 0, total), done: whole => this.configured(whole) });
				}
			}
		);
		this.next();
	}

	/** The whole configuration descriptor came: the host reads the device's strings, and sets its first configuration. */
	private configured(bytes: Uint8Array): void {
		this.configurationBytes = bytes;
		this.configuration = readBaseHalfBoardUsbConfiguration(bytes);
		const device = readBaseHalfBoardUsbDevice(this.device);
		const indices = device ? [device.manufacturer, device.name, device.serial].filter(index => index > 0) : [];
		const requests: IRequest[] = [];
		if (indices.length > 0) {
			requests.push({ name: 'GET_DESCRIPTOR(string 0)', setup: setup(0x80, 6, 0x0300, 0, 255), done: data => this.language = data.length >= 4 ? data[2] | (data[3] << 8) : this.language });
			for (const index of new Set(indices)) {
				requests.push({ name: `GET_DESCRIPTOR(string ${index})`, setup: setup(0x80, 6, 0x0300 | index, this.language, 255), done: data => this.strings.push({ index, bytes: data }) });
			}
		}
		const value = this.configuration?.value ?? 1;
		requests.push({ name: 'SET_CONFIGURATION', setup: setup(0x00, 9, value, 0, 0), done: () => this.setUp() });
		this.queue.unshift(...requests);
	}

	/** The configuration is set: each interface by its class, in their order, as a host binds its drivers. */
	private setUp(): void {
		this.state = 'configured';
		this.configuredFrame = this.frameOf(this.clock.nanos);
		this.heard({ is: 'configured', device: this.device, configuration: this.configurationBytes, strings: this.strings.slice() });
		const interfaces = this.configuration?.interfaces ?? [];
		const requests: IRequest[] = [];
		for (const each of interfaces) {
			const sending = each.endpoints.filter(endpoint => endpoint.type === 'interrupt' && endpoint.address & 0x80);
			if (each.interfaceClass === HID) {
				// SET_IDLE of 0 and the report descriptor (HID 1.11 §7.2.4, §7.1.1), then its reports are polled.
				requests.push(
					{ name: `SET_IDLE(interface ${each.number})`, setup: setup(0x21, 0x0a, 0, each.number, 0) },
					{
						name: `GET_DESCRIPTOR(HID report, interface ${each.number})`, setup: setup(0x81, 6, 0x2200, each.number, each.reportLength ?? 255), done: data => {
							this.heard({ is: 'report descriptor', interface: each.number, descriptor: data });
							sending.forEach(endpoint => this.poll(endpoint.address & 0x0f, endpoint.interval, each.number, true));
						}
					}
				);
			} else if (each.interfaceClass === CDC_COMMUNICATIONS) {
				// A terminal opens the port: its line's coding, then DTR and RTS (CDC PSTN 1.2 §6.3.10, §6.3.12).
				const data = interfaces.find(other => other.interfaceClass === CDC_DATA);
				const bulkIn = data?.endpoints.find(endpoint => endpoint.type === 'bulk' && endpoint.address & 0x80);
				const bulkOut = data?.endpoints.find(endpoint => endpoint.type === 'bulk' && !(endpoint.address & 0x80));
				requests.push(
					{ name: `SET_LINE_CODING(interface ${each.number})`, setup: setup(0x21, 0x20, 0, each.number, LINE_CODING.length), out: LINE_CODING },
					{
						name: `SET_CONTROL_LINE_STATE(interface ${each.number})`, setup: setup(0x21, 0x22, DTR_RTS, each.number, 0), done: () => {
							sending.forEach(endpoint => this.poll(endpoint.address & 0x0f, endpoint.interval, each.number, false));
							if (bulkIn && bulkOut) {
								this.cdc = { in: bulkIn.address & 0x0f, out: bulkOut.address & 0x0f };
								this.takeSoon();
								const size = this.ready.get(this.cdc.out);
								if (size !== undefined && this.toDevice.length > 0) {
									this.giveOut(this.cdc.out, size);
								}
							}
						}
					}
				);
			}
		}
		this.queue.unshift(...requests);
	}

	/** The frame a moment is in, from the end of the bus's reset. */
	private frameOf(nanos: number): number {
		return Math.floor((nanos - this.origin) / (BASEHALF_BOARD_USB_TIMES.frame * NANOS));
	}

	/** The start of the first frame at or after a moment. */
	private frameStart(nanos: number): number {
		const frame = BASEHALF_BOARD_USB_TIMES.frame * NANOS;
		return this.origin + Math.ceil((nanos - this.origin) / frame - 1e-9) * frame;
	}

	/** The next request goes at the start of the next frame, or after the time the last asks. */
	private next(after = 0): void {
		this.deadline.cancel();
		this.current = undefined;
		const request = this.queue.shift();
		if (!request) {
			return;
		}
		const at = this.frameStart(this.clock.nanos + after + 1);
		this.after(at - this.clock.nanos, () => this.begin(request));
	}

	private begin(request: IRequest): void {
		const length = request.setup[6] | (request.setup[7] << 8);
		const toHost = (request.setup[0] & 0x80) !== 0;
		this.current = { request, stage: length > 0 ? (toHost ? 'in' : 'out') : 'status in', data: [], length };
		// The device answers its data within 500 ms, and a request without data within 50 ms (USB 2.0 §9.2.6.4).
		this.deadline.schedule((length > 0 ? BASEHALF_BOARD_USB_TIMES.data : BASEHALF_BOARD_USB_TIMES.noData) * NANOS);
		this.usb.sendSetupPacket(request.setup);
		// What the device had ready on its control endpoint before the setup is of no transfer of this one.
		this.given.delete(0);
		const size = this.ready.get(0);
		if (size !== undefined) {
			this.wants(0, size);
		}
	}

	private refuse(why: 'stalled' | 'no answer'): void {
		const current = this.current;
		if (!current) {
			return;
		}
		this.heard({ is: 'refused', request: current.request.name, why });
		this.next();
	}

	private finish(): void {
		const current = this.current!;
		const data = new Uint8Array(current.data);
		this.current = undefined;
		current.request.done?.(data);
		this.next(current.request.after ?? 0);
	}

	/** The device gave a packet to the host on an endpoint. */
	private gave(endpoint: number, buffer: Uint8Array, taken: () => void): void {
		if (endpoint === 0) {
			const current = this.current;
			if (current?.stage === 'in') {
				this.later(() => {
					taken();
					current.data.push(...buffer);
					if (current.data.length >= current.length || buffer.length < this.packet0) {
						// The host's status: an empty packet to the device, once the device has its buffer ready for it.
						current.stage = 'status out';
						this.deadline.schedule(BASEHALF_BOARD_USB_TIMES.noData * NANOS);
						const size = this.ready.get(0);
						if (size !== undefined) {
							this.wants(0, size);
						}
					}
				});
			} else if (current?.stage === 'status in') {
				this.later(() => {
					taken();
					this.finish();
				});
			} else {
				// A packet of no transfer the host waits for is taken, as a host takes an empty status it no longer waits on.
				this.later(taken);
			}
			return;
		}
		const list = this.given.get(endpoint) ?? [];
		list.push({ buffer, taken });
		this.given.set(endpoint, list);
		if (this.cdc?.in === endpoint) {
			this.takeSoon();
		} else {
			this.schedulePoll(endpoint);
		}
	}

	/** The device has a buffer ready to take a packet from the host on an endpoint. */
	private wants(endpoint: number, size: number): void {
		if (endpoint !== 0) {
			this.ready.set(endpoint, size);
			if (this.cdc?.out === endpoint && this.toDevice.length > 0) {
				this.giveOut(endpoint, size);
			}
			return;
		}
		const current = this.current;
		if (current?.stage === 'out' && current.request.out) {
			this.ready.delete(0);
			this.usb.endpointReadDone(0, current.request.out.slice(0, size), PACKET_NANOS / 1000);
			current.stage = 'status in';
			this.deadline.schedule(BASEHALF_BOARD_USB_TIMES.noData * NANOS);
		} else if (current?.stage === 'status out') {
			this.ready.delete(0);
			this.usb.endpointReadDone(0, new Uint8Array(0), PACKET_NANOS / 1000);
			this.finish();
		} else {
			this.ready.set(0, size);
		}
	}

	private giveOut(endpoint: number, size: number): void {
		this.ready.delete(endpoint);
		const bytes = this.toDevice.splice(0, size);
		this.usb.endpointReadDone(endpoint, new Uint8Array(bytes), PACKET_NANOS / 1000);
	}

	/** A step of the host's own after the time a packet takes. */
	private later(step: () => void): void {
		const alarm = this.clock.createAlarm(step);
		alarm.schedule(PACKET_NANOS);
	}

	/** The CDC port's bulk endpoint is read as soon as the device gives it data. */
	private takeSoon(): void {
		if (this.cdc && (this.given.get(this.cdc.in)?.length ?? 0) > 0) {
			this.reading.schedule(PACKET_NANOS);
		}
	}

	private takeBulk(): void {
		const list = this.cdc ? this.given.get(this.cdc.in) : undefined;
		const packet = list?.shift();
		if (!packet) {
			return;
		}
		packet.taken();
		this.serial(packet.buffer);
		this.takeSoon();
	}

	/** An interrupt endpoint that sends to the host is polled from now on, every power of two of frames not above its interval. */
	private poll(endpoint: number, interval: number, number: number, hid: boolean): void {
		if (this.polled.has(endpoint)) {
			return;
		}
		const poll = { frames: baseHalfBoardUsbPollFrames(interval), interface: number, hid, due: false, alarm: this.clock.createAlarm(() => this.takePolled(endpoint)) };
		this.polled.set(endpoint, poll);
		this.schedulePoll(endpoint);
	}

	/** The next poll of an endpoint at which the device has a packet for the host. */
	private schedulePoll(endpoint: number): void {
		const poll = this.polled.get(endpoint);
		if (!poll || poll.due || (this.given.get(endpoint)?.length ?? 0) === 0) {
			return;
		}
		const now = this.frameOf(this.frameStart(this.clock.nanos));
		const frame = this.configuredFrame + Math.ceil((now - this.configuredFrame) / poll.frames) * poll.frames;
		poll.due = true;
		poll.alarm.schedule(this.origin + frame * BASEHALF_BOARD_USB_TIMES.frame * NANOS - this.clock.nanos);
	}

	private takePolled(endpoint: number): void {
		const poll = this.polled.get(endpoint);
		const packet = this.given.get(endpoint)?.shift();
		if (!poll || !packet) {
			return;
		}
		poll.due = false;
		packet.taken();
		if (poll.hid) {
			this.heard({ is: 'report', interface: poll.interface, bytes: packet.buffer });
		}
		// A packet given at the poll's moment waits for the next.
		const next = this.given.get(endpoint);
		if (next && next.length > 0) {
			poll.due = true;
			poll.alarm.schedule(poll.frames * BASEHALF_BOARD_USB_TIMES.frame * NANOS);
		}
	}
}
