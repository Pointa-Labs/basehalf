/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * USB as the run's host reads it (docs/specs/board-running.md, "USB", D212):
 * what the host hears of a device, its descriptors read by the USB 2.0
 * specification (chapter 9), a HID interface's report descriptor read by HID
 * 1.11 (section 6.2.2), each report the host took decoded by it, with the names of
 * the HID Usage Tables, and the report's `usb`. The host itself, which plays
 * the cable's other end in time, is the board engine's
 * (chips/blocks/usb/host.ts); this is what the run makes of what it hears.
 */

/** What the run's host hears of a device, each at the moment it is so. */
export type BaseHalfBoardUsbHeard =
	/** A device that attached `settled` seconds ago and stayed so long, which the host resets now: one that left sooner is no device it met. */
	| { readonly is: 'attached'; readonly settled: number }
	| { readonly is: 'detached' }
	/** Its configuration was set: its device descriptor, its whole configuration descriptor, and its strings by their indices. */
	| { readonly is: 'configured'; readonly device: Uint8Array; readonly configuration: Uint8Array; readonly strings: readonly { readonly index: number; readonly bytes: Uint8Array }[] }
	| { readonly is: 'report descriptor'; readonly interface: number; readonly descriptor: Uint8Array }
	/** A request the device refused, by a STALL, or did not answer within the time USB 2.0 allows it. */
	| { readonly is: 'refused'; readonly request: string; readonly why: 'stalled' | 'no answer' }
	/** An input report the host took from a HID interface's endpoint. */
	| { readonly is: 'report'; readonly interface: number; readonly bytes: Uint8Array };

/** The times the run's host takes, in seconds, by USB 2.0: TATTDB (section 7.1.7.3), TDRSTR and TRSTRCY (section 7.1.7.5), and TDSETADDR (section 9.2.6.3). */
export const BASEHALF_BOARD_USB_TIMES = { settle: 0.1, reset: 0.05, recover: 0.01, address: 0.002, frame: 0.001, data: 0.5, noData: 0.05 } as const;

/**
 * The frames between two polls of a full-speed interrupt endpoint by the
 * run's host: the largest power of two not above its `bInterval`, as a
 * computer's host controller schedules it (an xHCI controller polls only at
 * powers of two).
 */
export function baseHalfBoardUsbPollFrames(interval: number): number {
	let frames = 1;
	while (frames * 2 <= Math.max(1, interval)) {
		frames *= 2;
	}
	return frames;
}

/** A device descriptor's fields (USB 2.0 Table 9-8). */
export interface IBaseHalfBoardUsbDevice {
	readonly usb: number;
	readonly deviceClass: number;
	readonly packet0: number;
	readonly vendor: number;
	readonly product: number;
	readonly release: number;
	readonly manufacturer: number;
	readonly name: number;
	readonly serial: number;
	readonly configurations: number;
}

/** An endpoint (USB 2.0 Table 9-13): its address, its kind of transfer, its size, and its interval in frames. */
export interface IBaseHalfBoardUsbEndpoint {
	readonly address: number;
	readonly type: 'control' | 'isochronous' | 'bulk' | 'interrupt';
	readonly bytes: number;
	readonly interval: number;
}

/** An interface's first setting (USB 2.0 Table 9-12), with its endpoints and, for HID, its report descriptor's length. */
export interface IBaseHalfBoardUsbInterface {
	readonly number: number;
	readonly interfaceClass: number;
	readonly subclass: number;
	readonly protocol: number;
	readonly endpoints: readonly IBaseHalfBoardUsbEndpoint[];
	readonly reportLength?: number;
}

/** A configuration (USB 2.0 Table 9-10). */
export interface IBaseHalfBoardUsbConfiguration {
	readonly total: number;
	readonly value: number;
	readonly selfPowered: boolean;
	readonly milliamps: number;
	readonly interfaces: readonly IBaseHalfBoardUsbInterface[];
}

/** The classes of devices and interfaces by their codes, as USB-IF's list names them, short. */
const CLASSES: Readonly<Record<number, string>> = {
	0x01: 'audio', 0x02: 'CDC communications', 0x03: 'HID', 0x05: 'physical', 0x06: 'image', 0x07: 'printer', 0x08: 'mass storage', 0x09: 'hub',
	0x0a: 'CDC data', 0x0b: 'smart card', 0x0e: 'video', 0xdc: 'diagnostic', 0xe0: 'wireless', 0xef: 'miscellaneous', 0xfe: 'application', 0xff: 'vendor'
};

/** A class by its name, or its code as hexadecimal text. */
export function baseHalfBoardUsbClass(code: number): string {
	return CLASSES[code] ?? hex(code, 2);
}

function hex(value: number, digits: number): string {
	return `0x${value.toString(16).padStart(digits, '0')}`;
}

/** Reads a device descriptor, or nothing for bytes that are none. */
export function readBaseHalfBoardUsbDevice(bytes: Uint8Array): IBaseHalfBoardUsbDevice | undefined {
	if (bytes.length < 18 || bytes[1] !== 1) {
		return undefined;
	}
	const word = (at: number) => bytes[at] | (bytes[at + 1] << 8);
	return { usb: word(2), deviceClass: bytes[4], packet0: bytes[7], vendor: word(8), product: word(10), release: word(12), manufacturer: bytes[14], name: bytes[15], serial: bytes[16], configurations: bytes[17] };
}

/** Reads a whole configuration descriptor: its interfaces' first settings, each with its endpoints and its HID descriptor. */
export function readBaseHalfBoardUsbConfiguration(bytes: Uint8Array): IBaseHalfBoardUsbConfiguration | undefined {
	if (bytes.length < 9 || bytes[1] !== 2) {
		return undefined;
	}
	const interfaces: { number: number; interfaceClass: number; subclass: number; protocol: number; endpoints: IBaseHalfBoardUsbEndpoint[]; reportLength?: number }[] = [];
	let current: typeof interfaces[number] | undefined;
	for (let at = bytes[0]; at + 2 <= bytes.length && bytes[at] >= 2; at += bytes[at]) {
		const length = bytes[at], type = bytes[at + 1];
		if (at + length > bytes.length) {
			break;
		}
		if (type === 4 && length >= 9) {
			// An interface's other settings are not read: the host takes each interface's first.
			current = bytes[at + 3] === 0 ? { number: bytes[at + 2], interfaceClass: bytes[at + 5], subclass: bytes[at + 6], protocol: bytes[at + 7], endpoints: [] } : undefined;
			if (current) {
				interfaces.push(current);
			}
		} else if (type === 5 && length >= 7 && current) {
			current.endpoints.push({ address: bytes[at + 2], type: (['control', 'isochronous', 'bulk', 'interrupt'] as const)[bytes[at + 3] & 3], bytes: (bytes[at + 4] | (bytes[at + 5] << 8)) & 0x7ff, interval: bytes[at + 6] });
		} else if (type === 0x21 && length >= 9 && current) {
			// A HID descriptor names its report descriptor and that one's length (HID 1.11 section 6.2.1).
			for (let entry = at + 6; entry + 2 < at + length; entry += 3) {
				if (bytes[entry] === 0x22) {
					current.reportLength = bytes[entry + 1] | (bytes[entry + 2] << 8);
				}
			}
		}
	}
	return { total: bytes[2] | (bytes[3] << 8), value: bytes[5], selfPowered: (bytes[7] & 0x40) !== 0, milliamps: bytes[8] * 2, interfaces };
}

/** Reads a string descriptor's text, UTF-16LE (USB 2.0 section 9.6.7). */
export function readBaseHalfBoardUsbString(bytes: Uint8Array): string {
	let text = '';
	for (let at = 2; at + 1 < Math.min(bytes.length, bytes[0]); at += 2) {
		text += String.fromCharCode(bytes[at] | (bytes[at + 1] << 8));
	}
	return text;
}

/** A field of an input report (HID 1.11 section 6.2.2.5): where its bits are, how many, of what usages, and how they read. */
interface IHidField {
	readonly offset: number;
	readonly size: number;
	readonly count: number;
	readonly variable: boolean;
	readonly relative: boolean;
	readonly constant: boolean;
	/** The usages, each its page times 65536 and its ID; or a range of them. */
	readonly usages: readonly number[];
	readonly usageMin: number | undefined;
	readonly usageMax: number | undefined;
	readonly logicalMin: number;
	readonly logicalMax: number;
}

/** What an interface's input reports are, by their report IDs (0 where it has none). */
export interface IBaseHalfBoardHidLayout {
	readonly ids: boolean;
	readonly reports: ReadonlyMap<number, { readonly is: string; readonly fields: readonly IHidField[] }>;
}

/** The generic desktop page's application collections (HID Usage Tables, page 0x01). */
const APPLICATIONS: Readonly<Record<number, string>> = { 0x01: 'pointer', 0x02: 'mouse', 0x04: 'joystick', 0x05: 'gamepad', 0x06: 'keyboard', 0x07: 'keypad', 0x80: 'system control' };

/** What an application collection is, by its usage (HID Usage Tables, the generic desktop and consumer pages). */
function kindOf(usage: number | undefined): string {
	if (usage === undefined) {
		return 'unknown';
	}
	const page = usage >>> 16, id = usage & 0xffff;
	if (page === 0x01) {
		return APPLICATIONS[id] ?? usageText(usage);
	}
	if (page === 0x0c && id === 0x01) {
		return 'consumer control';
	}
	return page >= 0xff00 ? 'vendor' : usageText(usage);
}

/**
 * Reads a HID report descriptor (HID 1.11 section 6.2.2): its main items Input,
 * Output, Feature, Collection, and End Collection; its global items, with
 * Push and Pop; and its local items. Only input reports are kept, each by its
 * report ID with what its application collection is.
 */
export function readBaseHalfBoardHidLayout(bytes: Uint8Array): IBaseHalfBoardHidLayout {
	type Globals = { page: number; logicalMin: number; logicalMax: number; size: number; count: number; id: number };
	let globals: Globals = { page: 0, logicalMin: 0, logicalMax: 0, size: 0, count: 0, id: 0 };
	const stack: Globals[] = [];
	let usages: number[] = [];
	let usageMin: number | undefined;
	let usageMax: number | undefined;
	const collections: (number | undefined)[] = [];
	let application: number | undefined;
	let ids = false;
	const offsets = new Map<number, number>();
	const reports = new Map<number, { is: string; fields: IHidField[] }>();
	const full = (value: number, size: number) => size === 4 ? value >>> 0 : ((globals.page << 16) | value) >>> 0;
	for (let at = 0; at < bytes.length;) {
		const prefix = bytes[at];
		if (prefix === 0xfe) {
			// A long item, which no HID class defines: skipped by its size.
			at += 3 + (bytes[at + 1] ?? 0);
			continue;
		}
		const size = [0, 1, 2, 4][prefix & 3], type = (prefix >> 2) & 3, tag = prefix >> 4;
		let unsigned = 0;
		for (let byte = 0; byte < size; byte++) {
			unsigned |= (bytes[at + 1 + byte] ?? 0) << (8 * byte);
		}
		unsigned >>>= 0;
		const signed = size === 0 ? 0 : size === 4 ? unsigned | 0 : (unsigned << (32 - 8 * size)) >> (32 - 8 * size);
		at += 1 + size;
		if (type === 0) {
			if (tag === 0x8 || tag === 0x9 || tag === 0xb) {
				// Input, Output, Feature: each report's bits go on by their own kind; an input's are kept.
				const key = tag === 0x8 ? globals.id : 0x10000 * tag + globals.id;
				const offset = offsets.get(key) ?? 0;
				offsets.set(key, offset + globals.size * globals.count);
				if (tag === 0x8) {
					const report = reports.get(globals.id) ?? { is: kindOf(application), fields: [] };
					reports.set(globals.id, report);
					report.fields.push({ offset, size: globals.size, count: globals.count, constant: (unsigned & 1) !== 0, variable: (unsigned & 2) !== 0, relative: (unsigned & 4) !== 0, usages, usageMin, usageMax, logicalMin: globals.logicalMin, logicalMax: globals.logicalMax });
				}
			} else if (tag === 0xa) {
				const usage = usages[0] ?? usageMin;
				if (collections.length === 0) {
					application = usage;
				}
				collections.push(usage);
			} else if (tag === 0xc) {
				collections.pop();
			}
			usages = [];
			usageMin = usageMax = undefined;
		} else if (type === 1) {
			switch (tag) {
				case 0x0: globals.page = unsigned; break;
				case 0x1: globals.logicalMin = signed; break;
				// A logical maximum is unsigned where its minimum is not below 0 (HID 1.11, section 6.2.2.7, its remarks).
				case 0x2: globals.logicalMax = globals.logicalMin >= 0 ? unsigned : signed; break;
				case 0x7: globals.size = unsigned; break;
				case 0x8: globals.id = unsigned; ids = true; break;
				case 0x9: globals.count = unsigned; break;
				case 0xa: stack.push({ ...globals }); break;
				case 0xb: globals = stack.pop() ?? globals; break;
			}
		} else if (type === 2) {
			switch (tag) {
				case 0x0: usages.push(full(unsigned, size)); break;
				case 0x1: usageMin = full(unsigned, size); break;
				case 0x2: usageMax = full(unsigned, size); break;
			}
		}
	}
	return { ids, reports };
}

/** The names of the keyboard page's usages (HID Usage Tables, page 0x07), short: `A` for "Keyboard a and A". */
const KEYS: Readonly<Record<number, string>> = (() => {
	const names: Record<number, string> = { 0x01: 'ErrorRollOver', 0x02: 'POSTFail', 0x03: 'ErrorUndefined' };
	for (let id = 0x04; id <= 0x1d; id++) {
		names[id] = String.fromCharCode(0x41 + id - 0x04);
	}
	for (let id = 0x1e; id <= 0x26; id++) {
		names[id] = String(id - 0x1d);
	}
	names[0x27] = '0';
	const named: readonly (readonly [number, string])[] = [
		[0x28, 'Enter'], [0x29, 'Escape'], [0x2a, 'Backspace'], [0x2b, 'Tab'], [0x2c, 'Space'], [0x2d, '-'], [0x2e, '='], [0x2f, '['], [0x30, ']'],
		[0x31, '\\'], [0x32, 'Non-US #'], [0x33, ';'], [0x34, '\''], [0x35, '`'], [0x36, ','], [0x37, '.'], [0x38, '/'], [0x39, 'Caps Lock'],
		[0x46, 'Print Screen'], [0x47, 'Scroll Lock'], [0x48, 'Pause'], [0x49, 'Insert'], [0x4a, 'Home'], [0x4b, 'Page Up'], [0x4c, 'Delete'],
		[0x4d, 'End'], [0x4e, 'Page Down'], [0x4f, 'Right Arrow'], [0x50, 'Left Arrow'], [0x51, 'Down Arrow'], [0x52, 'Up Arrow'], [0x53, 'Num Lock'],
		[0x54, 'Keypad /'], [0x55, 'Keypad *'], [0x56, 'Keypad -'], [0x57, 'Keypad +'], [0x58, 'Keypad Enter'], [0x62, 'Keypad 0'], [0x63, 'Keypad .'],
		[0x64, 'Non-US \\'], [0x65, 'Application'], [0x66, 'Power'], [0x67, 'Keypad ='], [0x74, 'Execute'], [0x75, 'Help'], [0x76, 'Menu'],
		[0x77, 'Select'], [0x78, 'Stop'], [0x79, 'Again'], [0x7a, 'Undo'], [0x7b, 'Cut'], [0x7c, 'Copy'], [0x7d, 'Paste'], [0x7e, 'Find'],
		[0x7f, 'Mute'], [0x80, 'Volume Up'], [0x81, 'Volume Down'],
		[0xe0, 'Left Control'], [0xe1, 'Left Shift'], [0xe2, 'Left Alt'], [0xe3, 'Left GUI'], [0xe4, 'Right Control'], [0xe5, 'Right Shift'], [0xe6, 'Right Alt'], [0xe7, 'Right GUI']
	];
	for (const [id, name] of named) {
		names[id] = name;
	}
	for (let id = 0x3a; id <= 0x45; id++) {
		names[id] = `F${id - 0x39}`;
	}
	for (let id = 0x59; id <= 0x61; id++) {
		names[id] = `Keypad ${id - 0x58}`;
	}
	for (let id = 0x68; id <= 0x73; id++) {
		names[id] = `F${id - 0x68 + 13}`;
	}
	return names;
})();

/** The names of the consumer page's common usages (HID Usage Tables, page 0x0C). */
const CONSUMER: Readonly<Record<number, string>> = {
	0x30: 'Power', 0x31: 'Reset', 0x32: 'Sleep', 0x40: 'Menu', 0x6f: 'Display Brightness Increment', 0x70: 'Display Brightness Decrement',
	0xb0: 'Play', 0xb1: 'Pause', 0xb2: 'Record', 0xb3: 'Fast Forward', 0xb4: 'Rewind', 0xb5: 'Scan Next Track', 0xb6: 'Scan Previous Track',
	0xb7: 'Stop', 0xb8: 'Eject', 0xcd: 'Play/Pause', 0xe2: 'Mute', 0xe9: 'Volume Increment', 0xea: 'Volume Decrement',
	0x183: 'AL Consumer Control Configuration', 0x18a: 'AL Email Reader', 0x192: 'AL Calculator', 0x194: 'AL Local Machine Browser',
	0x221: 'AC Search', 0x223: 'AC Home', 0x224: 'AC Back', 0x225: 'AC Forward', 0x226: 'AC Stop', 0x227: 'AC Refresh', 0x22a: 'AC Bookmarks'
};

/** The generic desktop page's axes and system controls (HID Usage Tables, page 0x01). */
const AXES: Readonly<Record<number, string>> = { 0x30: 'x', 0x31: 'y', 0x32: 'z', 0x33: 'rx', 0x34: 'ry', 0x35: 'rz', 0x36: 'slider', 0x37: 'dial', 0x38: 'wheel', 0x39: 'hat' };
const SYSTEM: Readonly<Record<number, string>> = { 0x81: 'System Power Down', 0x82: 'System Sleep', 0x83: 'System Wake Up' };

/** A usage without a name, by its page and its ID. */
function usageText(usage: number): string {
	return `${hex(usage >>> 16, 2)}:${hex(usage & 0xffff, 4)}`;
}

/** What a HID input report says, decoded by its interface's layout. */
export interface IBaseHalfBoardHidDecoded {
	readonly report?: number;
	readonly keys?: readonly string[];
	readonly consumer?: readonly string[];
	readonly system?: readonly string[];
	readonly buttons?: readonly number[];
	readonly moves?: Readonly<Record<string, number>>;
	readonly axes?: Readonly<Record<string, number>>;
	readonly values?: Readonly<Record<string, number>>;
}

/** Decodes an input report by its interface's layout: its fields read from its bits, little-endian, after its report ID. */
export function decodeBaseHalfBoardHidReport(layout: IBaseHalfBoardHidLayout, bytes: Uint8Array): IBaseHalfBoardHidDecoded {
	const id = layout.ids ? bytes[0] ?? 0 : 0;
	const report = layout.reports.get(id);
	if (!report) {
		return layout.ids ? { report: id } : {};
	}
	const data = layout.ids ? bytes.subarray(1) : bytes;
	const read = (offset: number, size: number, signed: boolean): number => {
		let value = 0;
		for (let bit = 0; bit < size && bit < 32; bit++) {
			const at = offset + bit;
			if ((data[at >> 3] ?? 0) & (1 << (at & 7))) {
				value += 2 ** bit;
			}
		}
		return signed && size < 32 && value >= 2 ** (size - 1) ? value - 2 ** size : value;
	};
	let keys: string[] | undefined, consumer: string[] | undefined, system: string[] | undefined, buttons: number[] | undefined;
	let moves: Record<string, number> | undefined, axes: Record<string, number> | undefined, values: Record<string, number> | undefined;
	const take = (usage: number, value: number, relative: boolean, variable: boolean) => {
		const page = usage >>> 16, usageId = usage & 0xffff;
		if (page === 0x07) {
			keys ??= [];
			if (value !== 0 && usageId !== 0) {
				keys.push(KEYS[usageId] ?? usageText(usage));
			}
		} else if (page === 0x09) {
			buttons ??= [];
			if (value !== 0 && usageId !== 0) {
				buttons.push(usageId);
			}
		} else if (page === 0x0c && !(variable && relative)) {
			consumer ??= [];
			if (value !== 0 && usageId !== 0) {
				consumer.push(CONSUMER[usageId] ?? usageText(usage));
			}
		} else if (page === 0x0c) {
			(moves ??= {})[usageId === 0x238 ? 'pan' : usageText(usage)] = value;
		} else if (page === 0x01 && AXES[usageId] !== undefined && variable) {
			if (relative) {
				(moves ??= {})[AXES[usageId]] = value;
			} else {
				(axes ??= {})[AXES[usageId]] = value;
			}
		} else if (page === 0x01 && (SYSTEM[usageId] !== undefined || !variable)) {
			system ??= [];
			if (value !== 0 && usageId !== 0) {
				system.push(SYSTEM[usageId] ?? usageText(usage));
			}
		} else if (variable) {
			(values ??= {})[usageText(usage)] = value;
		}
	};
	for (const field of report.fields) {
		if (field.constant || field.size === 0) {
			continue;
		}
		const signed = field.logicalMin < 0;
		for (let index = 0; index < field.count; index++) {
			const value = read(field.offset + index * field.size, field.size, signed);
			if (field.variable) {
				const usage = field.usages[index] ?? (field.usageMin !== undefined ? field.usageMin + index : field.usages[field.usages.length - 1]);
				if (usage !== undefined) {
					take(usage, value, field.relative, true);
				}
				continue;
			}
			// An array: each value is an index of its usages, and one outside its logical range is none (HID 1.11 section 6.2.2.5).
			const first = field.usageMin ?? field.usages[0];
			if (first !== undefined) {
				const usage = value < field.logicalMin || value > field.logicalMax ? undefined
					: field.usageMin !== undefined ? field.usageMin + (value - field.logicalMin) : field.usages[value - field.logicalMin];
				take(usage ?? (first & 0xffff0000), usage === undefined ? 0 : 1, false, false);
			}
		}
	}
	return {
		...layout.ids ? { report: id } : {},
		...keys ? { keys } : {}, ...consumer ? { consumer } : {}, ...system ? { system } : {}, ...buttons ? { buttons } : {},
		...moves ? { moves } : {}, ...axes ? { axes } : {}, ...values ? { values } : {}
	};
}

/** A device in the report's `usb` (docs/specs/board-running.md, "USB"). */
export interface IBaseHalfBoardRunUsbDevice {
	readonly attached: number;
	readonly configured?: number;
	readonly detached?: number;
	readonly device?: { readonly vendor: string; readonly product: string; readonly release: string; readonly class?: string; readonly manufacturer?: string; readonly name?: string; readonly serial?: string };
	readonly configuration?: { readonly value: number; readonly amps: number; readonly selfPowered: boolean };
	readonly interfaces?: readonly {
		readonly number: number;
		readonly class: string;
		readonly endpoints: readonly { readonly address: string; readonly type: string; readonly bytes: number; readonly every?: number }[];
		readonly reports?: readonly { readonly id: number; readonly is: string }[];
		readonly note?: string;
	}[];
	readonly hid?: readonly ({ readonly at: number; readonly interface: number; readonly bytes: string } & IBaseHalfBoardHidDecoded)[];
	/** How many reports the host took, where there were more than the report keeps. */
	readonly reports?: number;
	readonly refused?: readonly { readonly request: string; readonly at: number; readonly why: string }[];
}

/** What the run's host found of the devices that attached, in order, which the report gives as `usb`. */
export class BaseHalfBoardUsbRecord {
	private readonly devices: {
		attached: number;
		configured?: number;
		detached?: number;
		device?: IBaseHalfBoardRunUsbDevice['device'];
		configuration?: IBaseHalfBoardUsbConfiguration;
		layouts: Map<number, IBaseHalfBoardHidLayout>;
		hid: ({ readonly at: number; readonly interface: number; readonly bytes: string } & IBaseHalfBoardHidDecoded)[];
		reports: number;
		refused: { readonly request: string; readonly at: number; readonly why: string }[];
	}[] = [];

	constructor(private readonly most: number, private readonly seconds: (value: number) => number) { }

	get any(): boolean {
		return this.devices.length > 0;
	}

	/** What the host heard at a moment, in seconds of the board's time. */
	hear(heard: BaseHalfBoardUsbHeard, at: number): void {
		const last = this.devices[this.devices.length - 1];
		if (heard.is === 'attached') {
			this.devices.push({ attached: this.seconds(at - heard.settled), layouts: new Map(), hid: [], reports: 0, refused: [] });
			return;
		}
		if (!last || last.detached !== undefined) {
			return;
		}
		switch (heard.is) {
			case 'detached':
				last.detached = this.seconds(at);
				return;
			case 'configured': {
				last.configured = this.seconds(at);
				const device = readBaseHalfBoardUsbDevice(heard.device);
				const string = (index: number | undefined) => {
					const found = index ? heard.strings.find(each => each.index === index) : undefined;
					return found ? readBaseHalfBoardUsbString(found.bytes) : undefined;
				};
				if (device) {
					const four = (value: number) => value.toString(16).padStart(4, '0');
					const manufacturer = string(device.manufacturer), name = string(device.name), serial = string(device.serial);
					last.device = {
						vendor: four(device.vendor), product: four(device.product), release: `${(device.release >> 8).toString(16)}.${(device.release & 0xff).toString(16).padStart(2, '0')}`,
						...device.deviceClass !== 0 ? { class: baseHalfBoardUsbClass(device.deviceClass) } : {},
						...manufacturer !== undefined ? { manufacturer } : {}, ...name !== undefined ? { name } : {}, ...serial !== undefined ? { serial } : {}
					};
				}
				last.configuration = readBaseHalfBoardUsbConfiguration(heard.configuration);
				return;
			}
			case 'report descriptor':
				last.layouts.set(heard.interface, readBaseHalfBoardHidLayout(heard.descriptor));
				return;
			case 'refused':
				if (last.refused.length < this.most) {
					last.refused.push({ request: heard.request, at: this.seconds(at), why: heard.why === 'stalled' ? 'the device stalled it' : 'the device did not answer it in the time USB 2.0 allows' });
				}
				return;
			case 'report': {
				last.reports++;
				if (last.hid.length >= this.most) {
					return;
				}
				const layout = last.layouts.get(heard.interface);
				last.hid.push({ at: this.seconds(at), interface: heard.interface, bytes: [...heard.bytes].map(byte => byte.toString(16).padStart(2, '0')).join(' '), ...layout ? decodeBaseHalfBoardHidReport(layout, heard.bytes) : {} });
				return;
			}
		}
	}

	/** The devices the host met in the run, each as the report's `usb` gives it, a device that is still there detached at `end` where the chip stopped. */
	report(): IBaseHalfBoardRunUsbDevice[] {
		return this.devices.map(device => {
			const configuration = device.configuration;
			return {
				attached: device.attached,
				...device.configured !== undefined ? { configured: device.configured } : {},
				...device.detached !== undefined ? { detached: device.detached } : {},
				...device.device ? { device: device.device } : {},
				...configuration ? {
					configuration: { value: configuration.value, amps: configuration.milliamps / 1000, selfPowered: configuration.selfPowered },
					interfaces: configuration.interfaces.map(each => {
						const layout = device.layouts.get(each.number);
						const note = each.interfaceClass === 0x08 ? 'The run\'s host mounts no drive: it sends no command to a mass storage interface.'
							: each.interfaceClass === 0xff ? 'The run\'s host sends nothing to a vendor interface.' : undefined;
						return {
							number: each.number, class: baseHalfBoardUsbClass(each.interfaceClass),
							endpoints: each.endpoints.map(endpoint => ({
								address: hex(endpoint.address, 2), type: endpoint.type, bytes: endpoint.bytes,
								...endpoint.type === 'interrupt' && endpoint.address & 0x80 ? { every: this.seconds(baseHalfBoardUsbPollFrames(endpoint.interval) * BASEHALF_BOARD_USB_TIMES.frame) } : {}
							})),
							...layout ? { reports: [...layout.reports].map(([id, report]) => ({ id, is: report.is })) } : {},
							...note !== undefined ? { note } : {}
						};
					})
				} : {},
				...device.hid.length > 0 ? { hid: device.hid } : {},
				...device.reports > device.hid.length ? { reports: device.reports } : {},
				...device.refused.length > 0 ? { refused: device.refused } : {}
			};
		});
	}

	/** A device still there when the chip stops or restarts is detached then: its pull-up goes with the chip. */
	detach(at: number): void {
		const last = this.devices[this.devices.length - 1];
		if (last && last.detached === undefined) {
			last.detached = this.seconds(at);
		}
	}
}
