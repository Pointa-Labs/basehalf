/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardVec2, IBaseHalfBoard, IBaseHalfBoardPart } from './basehalfBoardFormat.js';
import { turnBaseHalfBoardPoint } from './basehalfBoardGeometry.js';
import { baseHalfBoardLightColour, baseHalfBoardOhms } from './basehalfBoardRatings.js';
import { BaseHalfBoardSchematicKind } from './basehalfBoardSchematic.js';

/**
 * What the schematic reads of a board file (docs/specs/schematic.md): each
 * part's pins with their nets, what each part is drawn as, and which nets
 * are power, ground, or signals. All of it is told from the file alone.
 */

/** A pin of a part as the schematic draws it. */
export interface IBaseHalfBoardSchematicPartPin {
	/** The pin as a net of the file writes it: `U1.VIN` where the file names it, `R1.2` otherwise. */
	readonly pin: string;
	/** Its name as the file gives it, or the number of its pad. */
	readonly name: string;
	/** The numbers of its pads, in the footprint's order. */
	readonly numbers: readonly string[];
	readonly net: string | undefined;
	readonly open: boolean;
	/** Where its first pad stands on the board, seen from the top. */
	readonly board: BaseHalfBoardVec2;
}

export interface IBaseHalfBoardSchematicPart {
	readonly part: IBaseHalfBoardPart;
	readonly name: string;
	readonly is: BaseHalfBoardSchematicKind;
	/** Its pins, in the order of their first pads in the footprint. */
	readonly pins: readonly IBaseHalfBoardSchematicPartPin[];
	/** Whether a switch is closed at rest. */
	readonly closedAtRest: boolean;
}

/** What a net is to the schematic. */
export type BaseHalfBoardSchematicNetClass = 'power' | 'ground' | 'signal';

/** The kinds drawn as a box of pins or a connector: a head, which carries the others (docs/specs/schematic.md, "Heads and what hangs from them"). */
export const BASEHALF_SCHEMATIC_BOXES: ReadonlySet<BaseHalfBoardSchematicKind> = new Set<BaseHalfBoardSchematicKind>(['regulator', 'H-bridge', 'step driver', 'microcontroller', 'logic', 'sensor', 'chip', 'connector', 'stepper motor']);

/** The kinds of three pins drawn in the wires of a head. */
export const BASEHALF_SCHEMATIC_TRANSISTORS: ReadonlySet<BaseHalfBoardSchematicKind> = new Set<BaseHalfBoardSchematicKind>(['NPN transistor', 'PNP transistor', 'N-channel MOSFET', 'P-channel MOSFET']);

/** Whether a part is drawn as a head: a box, a connector, or a part of more than three pins. */
export function isBaseHalfBoardSchematicHead(part: IBaseHalfBoardSchematicPart): boolean {
	// A box of two pins of no kind of its own is drawn in the wires as any part of two ends is.
	if (part.is === 'chip' && part.pins.length <= 2) {
		return false;
	}
	return BASEHALF_SCHEMATIC_BOXES.has(part.is) || part.pins.length > 3 || (part.pins.length === 3 && !BASEHALF_SCHEMATIC_TRANSISTORS.has(part.is) && part.is !== 'potentiometer' && part.is !== 'servo' && part.is !== 'crystal');
}

/** The pins of a part: each name of `pins` with its pads, and each pad that no name names by its number, in the order of their first pads. */
function pinsOf(part: IBaseHalfBoardPart, nets: ReadonlyMap<string, string>, open: ReadonlySet<string>): IBaseHalfBoardSchematicPartPin[] {
	const order: string[] = [];
	for (const pad of part.footprint.pads) {
		if (pad.pin !== '' && !order.includes(pad.pin)) {
			order.push(pad.pin);
		}
	}
	const named = new Map<string, { name: string; numbers: readonly string[] }>();
	for (const [name, pads] of part.pinPads) {
		// Two names that share a pad name one pin: the first of them names it.
		if (!pads.some(pad => named.has(pad))) {
			for (const pad of pads) {
				named.set(pad, { name, numbers: pads });
			}
		}
	}
	const pins: IBaseHalfBoardSchematicPartPin[] = [];
	const done = new Set<string>();
	for (const number of order) {
		if (done.has(number)) {
			continue;
		}
		const given = named.get(number);
		const numbers = given ? given.numbers : [number];
		for (const each of numbers) {
			done.add(each);
		}
		const first = numbers[0];
		const name = given ? given.name : number;
		const key = `${part.name}\u0000${first}`;
		const pad = part.footprint.pads.find(candidate => candidate.pin === first)!;
		// Where the pad stands: the footprint mirrored for the bottom, turned, and moved, as the layout of the board puts it.
		const mirrored: BaseHalfBoardVec2 = part.side === 'bottom' ? [-pad.at[0], pad.at[1]] : pad.at;
		const turned = turnBaseHalfBoardPoint(mirrored, part.rotate);
		pins.push({ pin: `${part.name}.${name}`, name, numbers, net: nets.get(key), open: open.has(key), board: [part.at[0] + turned[0], part.at[1] + turned[1]] });
	}
	return pins;
}

const has = (text: string | undefined, pattern: RegExp) => text !== undefined && pattern.test(text);

/** The letters a part's name begins with, as reference designators are given: `R` of `R12`, `SW` of `SW1`. */
function lettersOf(name: string): string {
	return /^[A-Za-z]+/.exec(name)?.[0].toUpperCase() ?? '';
}

/** A value that is a capacitance, an inductance, or a frequency. */
const CAPACITANCE = /(?:^|[^a-z])\d+(?:[.,]\d+)?\s*[pnu\u00b5\u03bcm]?F(?![a-z])/i;
const INDUCTANCE = /(?:^|[^a-z])\d+(?:[.,]\d+)?\s*[pnu\u00b5\u03bcm]H(?![a-z])/;
const FREQUENCY = /\d+(?:[.,]\d+)?\s*[kKMG]?Hz/;
const ZENER = /zener|\btvs\b|^(BZX|BZT|MMSZ|SMAJ|SMBJ|P6KE|1N47\d\d|1N52\d\d)/i;
const P_CHANNEL = /p-?channel|\bpmos\b|\bP-?FET\b|^(AO3401|AO3407|IRLML6402|IRLML2244|SI2301|SI2305|BSS84|IRF9540|IRF9530|IRF4905|DMG2305|FDN340)/i;
const PNP = /\bpnp\b|^(2N3906|2N2907|BC557|BC556|BC558|BC327|S8550|MMBT3906|BC857|SS8550)/i;
const BATTERY = /\bbatter|\bcell\b|\bcr\d{4}\b|\b18650\b|\bli-?ion\b|\blipo\b/i;

/** What a resistor of the run stands for, by its value: a fuse, a lamp, a heater, or a thermistor. */
function resistorKind(value: string | undefined): BaseHalfBoardSchematicKind {
	if (has(value, /fuse|polyfuse/i) || (has(value, /\bPTC\b/i) && has(value, /\d\s*m?A\b/))) {
		return 'fuse';
	}
	if (has(value, /\blamp\b|\bbulb\b/i)) {
		return 'lamp';
	}
	if (has(value, /heater|heating/i)) {
		return 'heater';
	}
	if (has(value, /\bNTC\b|\bPTC\b|thermistor/i)) {
		return 'thermistor';
	}
	return 'resistor';
}

/** Whether a switch's words name a button that is pressed, and not a switch that is set. */
function isPushButton(part: IBaseHalfBoardPart): boolean {
	const words = [part.value, part.footprintName, part.name].filter((text): text is string => text !== undefined).join(' ');
	if (/\bbutton|\bpush|\btact/i.test(words)) {
		return true;
	}
	return !/switch|\bstop\b|limit|micro|\bkey\b|toggle|slide|reed/i.test(words);
}

/** What the run's model says a part is, where it says. */
function kindOfModel(part: IBaseHalfBoardPart): BaseHalfBoardSchematicKind | undefined {
	const model = part.model;
	switch (model?.is) {
		case undefined:
			return undefined;
		case 'supply':
			return model.capacity !== undefined || has(part.value, BATTERY) || has(part.footprintName, /batt/i) ? 'battery' : 'connector';
		case 'regulator': return 'regulator';
		case 'resistor': return resistorKind(part.value);
		// A capacitor of the run (D204): polarized where its footprint or its value says so.
		case 'capacitor': return /electrolytic|tantal|polar/i.test(`${part.footprintName ?? ''} ${part.value ?? ''}`) ? 'polarized capacitor' : 'capacitor';
		// An inductor of the run (D206).
		case 'inductor': return 'inductor';
		case 'led': return 'light';
		case 'diode': return has(part.value, ZENER) ? 'Zener diode' : 'diode';
		case 'button': return isPushButton(part) ? 'push button' : 'switch';
		case 'chip': return 'microcontroller';
		case 'logic': return 'logic';
		case 'clock':
		case 'reset':
		case 'i2c':
		case 'spi':
		case 'ssd1306':
		case 'encoder':
		// A flash on an RP2040's QSPI pins (D208).
		case 'flash':
			return 'chip';
		case 'motor': return 'DC motor';
		case 'bridge': return 'H-bridge';
		case 'stepper': return 'step driver';
		case 'servo': return 'servo';
		case 'mosfet': return 'N-channel MOSFET';
		case 'potentiometer': return 'potentiometer';
		case 'heater': return 'heater';
		case 'thermistor': return 'thermistor';
		// An analog sensor of the run (D195): its supply, its ground, and its outputs.
		case 'sensor': return 'sensor';
	}
}

/** What a part is drawn as, the first of its model, its pins' names, its value, its footprint, and its name that tells (docs/specs/schematic.md, "What a part is drawn as"). */
export function baseHalfBoardSchematicKind(part: IBaseHalfBoardPart, pins: readonly IBaseHalfBoardSchematicPartPin[]): BaseHalfBoardSchematicKind {
	const ofModel = kindOfModel(part);
	if (ofModel) {
		return ofModel;
	}
	const value = part.value;
	const footprint = part.footprintName?.toLowerCase() ?? '';
	const names = new Set(pins.map(pin => pin.name.toUpperCase()));
	const letters = lettersOf(part.name);
	const count = pins.length;
	// The names of its pins.
	if (count === 2 && names.has('A') && names.has('K')) {
		if (baseHalfBoardLightColour(value) || has(value, /\bLED\b/i) || footprint.startsWith('led') || letters === 'LED') {
			return 'light';
		}
		return has(value, ZENER) ? 'Zener diode' : 'diode';
	}
	if (count === 3 && names.has('G') && names.has('D') && names.has('S')) {
		return has(value, P_CHANNEL) ? 'P-channel MOSFET' : 'N-channel MOSFET';
	}
	if (count === 3 && names.has('B') && names.has('C') && names.has('E')) {
		return has(value, PNP) ? 'PNP transistor' : 'NPN transistor';
	}
	if (count === 4 && ['1A', '1B', '2A', '2B'].every(name => names.has(name)) && has(value, /motor|stepper/i)) {
		return 'stepper motor';
	}
	if (count === 1) {
		return 'test point';
	}
	// Its value.
	if (count === 2 && value !== undefined) {
		if (CAPACITANCE.test(value)) {
			return /electrolytic|^cp|tantal|^c_elec|radial/.test(footprint) || has(value, /electrolytic|tantal/i) ? 'polarized capacitor' : 'capacitor';
		}
		if (INDUCTANCE.test(value) || has(value, /ferrite|\bbead\b/i)) {
			return 'inductor';
		}
		if (FREQUENCY.test(value) && (letters === 'Y' || letters === 'X' || /hc49|crystal|xtal|resonator/.test(footprint))) {
			return 'crystal';
		}
		if (has(value, /fuse|polyfuse/i)) {
			return 'fuse';
		}
		if (has(value, BATTERY)) {
			return 'battery';
		}
		if (has(value, ZENER)) {
			return 'Zener diode';
		}
		if (baseHalfBoardOhms(value) !== undefined && (letters === 'R' || letters === '' || !/^[A-Z]/.test(letters))) {
			return 'resistor';
		}
	}
	// A crystal of three or four pads, its case on the others (D195); an oscillator, which a supply pin or an output names, is a box.
	if ((count === 3 || count === 4) && value !== undefined && FREQUENCY.test(value) && (letters === 'Y' || letters === 'X')
		&& !pins.some(pin => isBaseHalfBoardSchematicPowerName(pin.name) || /^(OUT\w*|EN|OE|ST)$/i.test(pin.name))) {
		return 'crystal';
	}
	// A push button of four pads, each two of them joined inside, as a tactile switch of 6 mm is (D195).
	if (count === 4 && (letters === 'SW' || letters === 'S') && has([value, part.footprintName].join(' '), /tact|push|button/i)) {
		return 'push button';
	}
	// Its footprint.
	if (/hc49|crystal|xtal|resonator/.test(footprint) && count <= 4) {
		return 'crystal';
	}
	if (/electrolytic|tantal/.test(footprint) && count === 2) {
		return 'polarized capacitor';
	}
	if (/pushbutton|tactile|^tact/.test(footprint) && count <= 4) {
		return 'push button';
	}
	if (/slideswitch|^switch/.test(footprint) && count <= 4) {
		return 'switch';
	}
	if (/^(pinrow|pinheader|header|jst|molex|terminal|screwterminal|usb|barrel|dcjack|conn|socket|idc|rj45|jack|sdcard|microsd)/.test(footprint)) {
		return 'connector';
	}
	// The letters of its name.
	if (count === 2) {
		switch (letters) {
			case 'R': return resistorKind(value);
			case 'C': return 'capacitor';
			case 'L': case 'FB': return 'inductor';
			case 'D': return 'diode';
			case 'LED': return 'light';
			case 'Y': case 'X': return 'crystal';
			case 'F': return 'fuse';
			case 'SW': case 'S': case 'K': return 'push button';
			case 'BT': case 'B': return 'battery';
			case 'M': return 'DC motor';
			case 'TH': case 'RT': return 'thermistor';
			case 'J': case 'P': case 'CN': case 'X1': return 'connector';
		}
	}
	if (count === 3 && (letters === 'RV' || letters === 'VR' || letters === 'POT')) {
		return 'potentiometer';
	}
	if (count === 3 && letters === 'Q') {
		return 'NPN transistor';
	}
	if (letters === 'J' || letters === 'P' || letters === 'CN' || letters === 'CON') {
		return 'connector';
	}
	return 'chip';
}

/**
 * The ends of a push button or a switch of four pads, each two pads that the
 * part joins inside (D195): of a tactile switch of 6 mm, pads 1 and 2 are one
 * end and 3 and 4 the other, and its contact joins the two ends. Where the
 * run's `between` names two pins of one of those pairs, the pairs are the
 * others that part them: 1 and 4 with 2 and 3, or 1 and 3 with 2 and 4. The
 * pins are taken in the order of their pads.
 */
function buttonEnds(part: IBaseHalfBoardSchematicPart): readonly (readonly [IBaseHalfBoardSchematicPartPin, IBaseHalfBoardSchematicPartPin])[] {
	const pins = part.pins;
	const model = part.part.model;
	const between = model?.is === 'button' ? model.between : undefined;
	const named = (name: string) => pins.findIndex(pin => pin.name === name || pin.numbers.includes(name));
	const switched = between ? between.map(named) : [];
	const pairings: readonly (readonly [readonly [number, number], readonly [number, number]])[] = [[[0, 1], [2, 3]], [[0, 3], [1, 2]], [[0, 2], [1, 3]]];
	const parts = (pairing: readonly (readonly [number, number])[]) => switched.length !== 2 || switched.some(index => index < 0) || !pairing.some(pair => pair.includes(switched[0]) && pair.includes(switched[1]));
	const chosen = pairings.find(parts) ?? pairings[0];
	return chosen.map(([one, other]) => [pins[one], pins[other]] as const);
}

/**
 * The case pads of a crystal of four pads (D195), which its symbol draws as
 * one pin to the ground: the two on a ground net, else the two named as a
 * ground or a case (`GND`, `G1`, `CASE`), else pads 2 and 4, as a crystal of
 * four pads in a package of 3.2 by 2.5 mm or smaller has them, its crystal on
 * pads 1 and 3.
 */
function caseOf(part: IBaseHalfBoardSchematicPart, classes: ReadonlyMap<string, BaseHalfBoardSchematicNetClass>): readonly [IBaseHalfBoardSchematicPartPin, IBaseHalfBoardSchematicPartPin] {
	const grounded = part.pins.filter(pin => pin.net !== undefined && classes.get(pin.net) === 'ground');
	if (grounded.length === 2) {
		return [grounded[0], grounded[1]];
	}
	const named = part.pins.filter(pin => isBaseHalfBoardSchematicGroundName(pin.name) || /^(G\d*|CASE\d*)$/i.test(pin.name));
	if (named.length === 2) {
		return [named[0], named[1]];
	}
	return [part.pins[1], part.pins[3]];
}

/**
 * A part of four pads with the pads it joins inside drawn as one pin each
 * (D195): a push button's or a switch's two ends, and a crystal's case. Two
 * pins are one where they are on one net, or one of them is on none; a part
 * whose joined pins are on two nets keeps its four pins, which the drawing
 * then shows as the file has them.
 */
function joinedInside(part: IBaseHalfBoardSchematicPart, classes: ReadonlyMap<string, BaseHalfBoardSchematicNetClass>): IBaseHalfBoardSchematicPart {
	if (part.pins.length !== 4 || (part.is !== 'push button' && part.is !== 'switch' && part.is !== 'crystal')) {
		return part;
	}
	const pairs = part.is === 'crystal' ? [caseOf(part, classes)] : buttonEnds(part);
	if (!pairs.every(([one, other]) => one.net === undefined || other.net === undefined || one.net === other.net)) {
		return part;
	}
	const order = (pin: IBaseHalfBoardSchematicPartPin) => part.pins.indexOf(pin);
	const pins: IBaseHalfBoardSchematicPartPin[] = [];
	for (const pin of part.pins) {
		const pair = pairs.find(each => each.includes(pin));
		if (!pair) {
			pins.push(pin);
			continue;
		}
		const [first, second] = [...pair].sort((one, other) => order(one) - order(other));
		if (pin !== first) {
			continue;
		}
		// The pin of the two that is in a net names the end, so that its net's pins name it.
		const named = first.net !== undefined || second.net === undefined ? first : second;
		pins.push({ pin: named.pin, name: named.name, numbers: [...first.numbers, ...second.numbers], net: named.net, open: first.open && second.open, board: named.board });
	}
	return { ...part, pins };
}

/** Whether a pin's name is a ground's (docs/specs/schematic.md, "Power and ground"). */
export function isBaseHalfBoardSchematicGroundName(name: string): boolean {
	return /^(A|D|P|S)?GND\w*$|^VSS\w*$|^0V$|^V-$/i.test(name);
}

/** Whether a pin's name is a supply's. */
export function isBaseHalfBoardSchematicPowerName(name: string): boolean {
	return /^(A|D)?V(CC|DD)\w*$|^V(CCA|DDA|BAT|BUS|M|MOT|SYS|IN|IO|DDIO|CCIO)$|^V\+$/i.test(name);
}

/** Whether a net's name is a supply's: `VCC…`, `VDD…`, `VIN…`, `VBUS`, `VBAT`, or a voltage, as `5V`, `3V3`, `V12`, `+5V`. */
function isPowerNetName(name: string): boolean {
	return /^(VCC|VDD|VIN)\w*$|^(VBUS|VBAT|VSYS|VMOT|VM)$|^\+?\d+V\d*$|^V\d+(V\d+)?$|^\+\d+(\.\d+)?V$/i.test(name);
}

/**
 * The parts of a board as the schematic draws them, and what each net is: a
 * net that a supply's pin of 0 V or a ground pin is on, or named so, is
 * ground; one that a supply's pin above 0 V, a regulator's input or output,
 * or a supply pin of a part is on, or named as a supply, is power; every
 * other net is a signal.
 */
export function baseHalfBoardSchematicParts(board: IBaseHalfBoard): { readonly parts: readonly IBaseHalfBoardSchematicPart[]; readonly nets: ReadonlyMap<string, BaseHalfBoardSchematicNetClass> } {
	const netOf = new Map<string, string>();
	for (const net of board.nets) {
		for (const pin of net.pins) {
			netOf.set(`${pin.part}\u0000${pin.pin}`, net.name);
		}
	}
	const open = new Set(board.open.map(pin => `${pin.part}\u0000${pin.pin}`));
	const parts = board.parts.map(part => {
		const pins = pinsOf(part, netOf, open);
		const is = baseHalfBoardSchematicKind(part, pins);
		const closedAtRest = part.model?.is === 'button' && part.model.normally === 'closed';
		return { part, name: part.name, is, pins, closedAtRest };
	});
	const classes = new Map<string, BaseHalfBoardSchematicNetClass>();
	for (const net of board.nets) {
		classes.set(net.name, 'signal');
	}
	const mark = (net: string | undefined, what: 'power' | 'ground') => {
		if (net !== undefined && (what === 'ground' || classes.get(net) !== 'ground')) {
			classes.set(net, what);
		}
	};
	for (const net of board.nets) {
		if (isBaseHalfBoardSchematicGroundName(net.name)) {
			mark(net.name, 'ground');
		}
	}
	for (const each of parts) {
		const model = each.part.model;
		for (const pin of each.pins) {
			if (pin.net === undefined) {
				continue;
			}
			if (model?.is === 'supply') {
				const volts = model.volts.get(pin.name);
				if (volts === 0) {
					mark(pin.net, 'ground');
				}
				continue;
			}
			// A ground pin of a part makes its net ground.
			if (isBaseHalfBoardSchematicGroundName(pin.name)) {
				mark(pin.net, 'ground');
			}
		}
	}
	for (const each of parts) {
		const model = each.part.model;
		for (const pin of each.pins) {
			if (pin.net === undefined || classes.get(pin.net) === 'ground') {
				continue;
			}
			if (model?.is === 'supply') {
				if ((model.volts.get(pin.name) ?? 0) > 0) {
					mark(pin.net, 'power');
				}
			} else if (model?.is === 'regulator' || each.is === 'regulator') {
				if (pin.name === 'VIN' || pin.name === 'VOUT') {
					mark(pin.net, 'power');
				}
			} else if (isBaseHalfBoardSchematicPowerName(pin.name)) {
				mark(pin.net, 'power');
			}
		}
	}
	for (const net of board.nets) {
		if (classes.get(net.name) === 'signal' && isPowerNetName(net.name)) {
			classes.set(net.name, 'power');
		}
	}
	return { parts: parts.map(part => joinedInside(part, classes)), nets: classes };
}
