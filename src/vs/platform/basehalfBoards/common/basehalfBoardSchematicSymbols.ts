/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { BaseHalfBoardSensorQuantity } from './basehalfBoardCircuit.js';
import { BASEHALF_BOARD_SENSED_QUANTITIES } from './basehalfBoardSensors.js';
import { BaseHalfBoardVec2 } from './basehalfBoardFormat.js';
import {
	BaseHalfBoardSchematicBox,
	BaseHalfBoardSchematicDirection,
	BaseHalfBoardSchematicKind,
	BaseHalfBoardSchematicShape,
	BASEHALF_SCHEMATIC_MOTION_TEXT,
	BASEHALF_SCHEMATIC_TEXT,
	baseHalfBoardSchematicBoxOf,
	baseHalfBoardSchematicTextBox,
	baseHalfBoardSchematicShapeBox,
	baseHalfBoardSchematicTextWidth,
	IBaseHalfBoardSchematicPin,
	IBaseHalfBoardSchematicSymbol
} from './basehalfBoardSchematic.js';
import { IBaseHalfBoardSchematicPart, IBaseHalfBoardSchematicPartPin } from './basehalfBoardSchematicParts.js';

/**
 * The symbols of a schematic, by IEC 60617 (docs/specs/schematic.md,
 * "Symbols"), each drawn about the origin of the sheet in steps, its pins'
 * ends on whole steps. The layout moves a symbol where it stands and mirrors
 * it from left to right; a text is never turned.
 */

const line = (...points: BaseHalfBoardVec2[]): BaseHalfBoardSchematicShape => ({ kind: 'line', points });
const outline = (...points: BaseHalfBoardVec2[]): BaseHalfBoardSchematicShape => ({ kind: 'polygon', points, fill: false });
const filled = (...points: BaseHalfBoardVec2[]): BaseHalfBoardSchematicShape => ({ kind: 'polygon', points, fill: true });
const rect = (x1: number, y1: number, x2: number, y2: number): BaseHalfBoardSchematicShape => outline([x1, y1], [x2, y1], [x2, y2], [x1, y2]);
const circle = (x: number, y: number, radius: number, fill = false): BaseHalfBoardSchematicShape => ({ kind: 'circle', at: [x, y], radius, fill });
const arc = (x: number, y: number, radius: number, from: number, to: number): BaseHalfBoardSchematicShape => ({ kind: 'arc', at: [x, y], radius, from, to });
const text = (value: string, x: number, y: number, align: 'left' | 'center' | 'right', role: 'name' | 'value' | 'pin name' | 'pin number' | 'sign', size: 'normal' | 'small' = role === 'pin number' ? 'small' : 'normal'): BaseHalfBoardSchematicShape => ({ kind: 'text', text: value, at: [x, y], size, align, role });

/** An arrowhead at `to`, pointing from `from`. */
function arrowhead(from: BaseHalfBoardVec2, to: BaseHalfBoardVec2, length = 0.3, width = 0.14): BaseHalfBoardSchematicShape {
	const dx = to[0] - from[0], dy = to[1] - from[1];
	const reach = Math.hypot(dx, dy) || 1;
	const ux = dx / reach, uy = dy / reach;
	const back: BaseHalfBoardVec2 = [to[0] - ux * length, to[1] - uy * length];
	return filled(to, [back[0] - uy * width, back[1] + ux * width], [back[0] + uy * width, back[1] - ux * width]);
}

/** A value of more than so many letters is written on several lines, broken at its spaces. */
const VALUE_LINE = 14;
/** The lines of text stand this far apart, baseline to baseline. */
export const BASEHALF_SCHEMATIC_LINE = 0.95;

/** A value broken into lines of at most {@link VALUE_LINE} letters at its spaces; a word longer than that is a line of its own. */
export function baseHalfBoardSchematicValueLines(value: string | undefined): string[] {
	if (!value?.trim()) {
		return [];
	}
	const lines: string[] = [];
	let current = '';
	for (const word of value.trim().split(/\s+/)) {
		if (current && [...current].length + 1 + [...word].length > VALUE_LINE) {
			lines.push(current);
			current = word;
		} else {
			current = current ? `${current} ${word}` : word;
		}
	}
	if (current) {
		lines.push(current);
	}
	return lines;
}

/** A symbol as it is being made, about the origin. */
interface IDrawn {
	readonly shapes: BaseHalfBoardSchematicShape[];
	readonly pins: { readonly pin: IBaseHalfBoardSchematicPartPin; readonly at: BaseHalfBoardVec2; readonly base: BaseHalfBoardVec2; readonly direction: BaseHalfBoardSchematicDirection }[];
	body: BaseHalfBoardSchematicBox;
	light?: IBaseHalfBoardSchematicSymbol['light'];
	motor?: IBaseHalfBoardSchematicSymbol['motor'];
	contact?: IBaseHalfBoardSchematicSymbol['contact'];
	panel?: IBaseHalfBoardSchematicSymbol['panel'];
}

function finish(part: IBaseHalfBoardSchematicPart, drawn: IDrawn): IBaseHalfBoardSchematicSymbol {
	const pins: IBaseHalfBoardSchematicPin[] = drawn.pins.map(({ pin, at, base, direction }) => ({
		pin: pin.pin, name: pin.name, numbers: pin.numbers, at, base, direction, ...(pin.net !== undefined ? { net: pin.net } : {}), open: pin.open
	}));
	const boxes: BaseHalfBoardSchematicBox[] = [drawn.body, ...drawn.shapes.map(baseHalfBoardSchematicShapeBox), ...pins.map(pin => [Math.min(pin.at[0], pin.base[0]), Math.min(pin.at[1], pin.base[1]), Math.max(pin.at[0], pin.base[0]), Math.max(pin.at[1], pin.base[1])] as const)];
	for (const shape of [...drawn.contact?.open ?? [], ...drawn.contact?.closed ?? []]) {
		boxes.push(baseHalfBoardSchematicShapeBox(shape));
	}
	if (drawn.motor) {
		const { at, radius } = drawn.motor;
		boxes.push([at[0] - radius, at[1] - radius, at[0] + radius, at[1] + radius]);
		// The line its speed is written on, kept for the widest speed.
		boxes.push(baseHalfBoardSchematicTextBox(BASEHALF_SCHEMATIC_MOTION_TEXT, drawn.motor.text, 'normal', drawn.motor.align));
	}
	return {
		part: part.name, is: part.is, body: drawn.body, place: baseHalfBoardSchematicBoxOf(boxes)!, shapes: drawn.shapes, pins,
		...(drawn.light ? { light: drawn.light } : {}), ...(drawn.motor ? { motor: drawn.motor } : {}), ...(drawn.contact ? { contact: drawn.contact } : {}),
		...(drawn.panel ? { panel: drawn.panel } : {})
	};
}

//#region Parts of two ends

/** The kinds drawn with two ends, from left to right: what each draws between its ends, how far its body reaches, and where its stems begin. */
interface ITwoEnded {
	/** The shapes between the stems, about the origin, for the symbol lying from left to right. */
	readonly shapes: readonly BaseHalfBoardSchematicShape[];
	/** How far the stems reach in from the ends at -2 and 2. */
	readonly inner: readonly [number, number];
	/** The body's half height. */
	readonly half: number;
	readonly light?: IDrawn['light'];
	readonly motor?: IDrawn['motor'];
	readonly contact?: IDrawn['contact'];
}

function twoEnded(kind: BaseHalfBoardSchematicKind, closedAtRest: boolean): ITwoEnded {
	switch (kind) {
		case 'resistor':
			return { shapes: [rect(-1, -0.4, 1, 0.4)], inner: [-1, 1], half: 0.4 };
		case 'fuse':
			return { shapes: [rect(-1, -0.35, 1, 0.35), line([-1, 0], [1, 0])], inner: [-1, 1], half: 0.35 };
		case 'thermistor':
			return { shapes: [rect(-1, -0.4, 1, 0.4), line([-1.5, 0.75], [-1.1, 0.75], [0.9, -0.75])], inner: [-1, 1], half: 0.75 };
		case 'heater':
			return { shapes: [rect(-1, -0.45, 1, 0.45), line([-0.5, -0.45], [-0.5, 0.45]), line([0, -0.45], [0, 0.45]), line([0.5, -0.45], [0.5, 0.45])], inner: [-1, 1], half: 0.45 };
		case 'capacitor':
			return { shapes: [line([-0.2, -0.8], [-0.2, 0.8]), line([0.2, -0.8], [0.2, 0.8])], inner: [-0.2, 0.2], half: 0.8 };
		case 'polarized capacitor':
			return { shapes: [rect(-0.4, -0.8, -0.2, 0.8), line([0.2, -0.8], [0.2, 0.8]), text('+', -0.85, -0.45, 'center', 'sign')], inner: [-0.4, 0.2], half: 0.8 };
		case 'inductor':
			return { shapes: [-0.75, -0.25, 0.25, 0.75].map(x => arc(x, 0, 0.25, 0, 180)), inner: [-1, 1], half: 0.25 };
		case 'crystal':
			return { shapes: [line([-0.6, -0.7], [-0.6, 0.7]), line([0.6, -0.7], [0.6, 0.7]), rect(-0.3, -0.6, 0.3, 0.6)], inner: [-0.6, 0.6], half: 0.7 };
		case 'lamp':
			return { shapes: [circle(0, 0, 0.7), line([-0.5, -0.5], [0.5, 0.5]), line([-0.5, 0.5], [0.5, -0.5])], inner: [-0.7, 0.7], half: 0.7 };
		case 'diode':
			return { shapes: [outline([-0.5, -0.5], [-0.5, 0.5], [0.5, 0]), line([0.5, -0.5], [0.5, 0.5])], inner: [-0.5, 0.5], half: 0.5 };
		case 'Zener diode':
			return { shapes: [outline([-0.5, -0.5], [-0.5, 0.5], [0.5, 0]), line([0.3, 0.6], [0.5, 0.5], [0.5, -0.5], [0.7, -0.6])], inner: [-0.5, 0.5], half: 0.6 };
		case 'light': {
			const triangle: BaseHalfBoardVec2[] = [[-0.5, -0.5], [-0.5, 0.5], [0.5, 0]];
			return {
				shapes: [
					outline(...triangle), line([0.5, -0.5], [0.5, 0.5]),
					line([-0.05, -0.65], [0.45, -1.15]), arrowhead([-0.05, -0.65], [0.45, -1.15]),
					line([0.4, -0.6], [0.9, -1.1]), arrowhead([0.4, -0.6], [0.9, -1.1])
				],
				inner: [-0.5, 0.5], half: 1.15, light: { polygon: triangle, at: [0, 0], radius: 1.3 }
			};
		}
		case 'battery':
			return { shapes: [line([-0.2, -0.9], [-0.2, 0.9]), line([0.2, -0.45], [0.2, 0.45]), text('+', -0.75, -0.55, 'center', 'sign')], inner: [-0.2, 0.2], half: 0.9 };
		case 'DC motor':
			return { shapes: [circle(0, 0, 1), text('M', 0, 0.29, 'center', 'sign')], inner: [-1, 1], half: 1, motor: { at: [0, 0], radius: 1.3, text: [0, 0], align: 'center' } };
		case 'push button':
		case 'switch': {
			const terminals = [circle(-1, 0, 0.15), circle(1, 0, 0.15)];
			const actuator = kind === 'push button' ? [line([0, -0.3], [0, -1.0]), line([-0.35, -1.0], [0.35, -1.0])] : [];
			const stop = closedAtRest ? [line([1, 0], [1, -0.45])] : [];
			const open = [line([-0.85, 0], [0.85, -0.6])];
			const closed = closedAtRest ? [line([-0.85, 0], [1.05, -0.4])] : [line([-0.85, 0], [0.85, 0])];
			return {
				shapes: [...terminals, ...actuator, ...stop], inner: [-1.15, 1.15], half: kind === 'push button' ? 1.0 : 0.6,
				contact: { open: closedAtRest ? closed : open, closed: closedAtRest ? open : closed, closedAtRest }
			};
		}
		default:
			// A part of two pins of no kind of its own: a box.
			return { shapes: [rect(-1, -0.5, 1, 0.5)], inner: [-1, 1], half: 0.5 };
	}
}

/** The two ends of a part of two ends: for a diode and a light its anode and its cathode, for a polarized capacitor and a battery its plus first, and otherwise its pins in the order of their pads. */
export function baseHalfBoardSchematicEnds(part: IBaseHalfBoardSchematicPart): readonly [IBaseHalfBoardSchematicPartPin, IBaseHalfBoardSchematicPartPin] {
	const [first, second] = part.pins;
	const named = (name: string) => part.pins.find(pin => pin.name.toUpperCase() === name);
	if (part.is === 'diode' || part.is === 'Zener diode' || part.is === 'light') {
		const anode = named('A'), cathode = named('K');
		if (anode && cathode) {
			return [anode, cathode];
		}
	}
	if (part.is === 'battery' || part.is === 'polarized capacitor') {
		const plus = named('+') ?? (part.part.model?.is === 'supply' ? part.pins.find(pin => ((part.part.model as { volts: ReadonlyMap<string, number> }).volts.get(pin.name) ?? 0) > 0) : undefined);
		const minus = part.pins.find(pin => pin !== plus);
		if (plus && minus) {
			return [plus, minus];
		}
	}
	return [first, second ?? first];
}

/** How a part of two ends stands: across the sheet from left to right, or along it from top to bottom; `flipped` puts its second end first. */
export interface IBaseHalfBoardSchematicTwoEndedPose {
	readonly upright: boolean;
	readonly flipped: boolean;
}

/** Where the texts of a part of two ends go, and where the speed of a motor is written while it turns. */
function twoEndedTexts(part: IBaseHalfBoardSchematicPart, upright: boolean, half: number, motor: boolean): BaseHalfBoardSchematicShape[] {
	const lines = [part.name, ...baseHalfBoardSchematicValueLines(part.part.value)];
	// A motor keeps a line for its speed.
	if (motor) {
		lines.push('');
	}
	const height = BASEHALF_SCHEMATIC_TEXT.normal.height;
	const shapes: BaseHalfBoardSchematicShape[] = [];
	if (upright) {
		// Beside the body, to its right, the lines centred on its middle.
		const x = Math.max(half, 0.4) + 0.45;
		const top = -((lines.length - 1) * BASEHALF_SCHEMATIC_LINE) / 2 + height / 2;
		lines.forEach((value, index) => {
			if (value) {
				shapes.push(text(value, x, top + index * BASEHALF_SCHEMATIC_LINE, 'left', index === 0 ? 'name' : 'value'));
			}
		});
	} else {
		// The name above the body and the value under it.
		shapes.push(text(part.name, 0, -half - 0.3, 'center', 'name'));
		lines.slice(1).forEach((value, index) => {
			if (value) {
				shapes.push(text(value, 0, half + 0.3 + height + index * BASEHALF_SCHEMATIC_LINE, 'center', 'value'));
			}
		});
	}
	return shapes;
}

/** Turns a shape of a symbol lying from left to right into one standing from top to bottom, its first end on top: x becomes y and y becomes -x. */
function standUp(shape: BaseHalfBoardSchematicShape): BaseHalfBoardSchematicShape {
	const turn = (point: BaseHalfBoardVec2): BaseHalfBoardVec2 => [-point[1], point[0]];
	switch (shape.kind) {
		case 'line':
		case 'polygon':
			return { ...shape, points: shape.points.map(turn) };
		case 'circle':
			return { ...shape, at: turn(shape.at) };
		case 'arc':
			// Turned a quarter of a turn with the clock, as the sheet is seen.
			return { ...shape, at: turn(shape.at), from: shape.from - 90, to: shape.to - 90 };
		case 'text':
			// A sign keeps its place beside its end, upright.
			return { ...shape, at: [-shape.at[1], shape.at[0]] };
	}
}

/** Mirrors a shape from left to right about the line `x = 0`. */
export function mirrorBaseHalfBoardSchematicShape(shape: BaseHalfBoardSchematicShape): BaseHalfBoardSchematicShape {
	const flip = (point: BaseHalfBoardVec2): BaseHalfBoardVec2 => [-point[0], point[1]];
	switch (shape.kind) {
		case 'line':
		case 'polygon':
			return { ...shape, points: shape.points.map(flip) };
		case 'circle':
			return { ...shape, at: flip(shape.at) };
		case 'arc':
			return { ...shape, at: flip(shape.at), from: 180 - shape.to, to: 180 - shape.from };
		case 'text':
			return { ...shape, at: flip(shape.at), align: shape.align === 'left' ? 'right' : shape.align === 'right' ? 'left' : 'center' };
	}
}

/**
 * A part of two ends, lying from left to right with its first end on the left,
 * or standing with it on top; `flipped` puts the second end first. Its ends
 * are two steps from its middle, and each shows its pad's number beside its
 * stem.
 */
export function baseHalfBoardSchematicTwoEnded(part: IBaseHalfBoardSchematicPart, pose: IBaseHalfBoardSchematicTwoEndedPose): IBaseHalfBoardSchematicSymbol {
	const kind = twoEnded(part.is, part.closedAtRest);
	const ends = baseHalfBoardSchematicEnds(part);
	// A symbol lies from its first end to its second; a flipped one is the same symbol mirrored, so that its second end comes first.
	const along = (shape: BaseHalfBoardSchematicShape) => pose.flipped ? mirrorBaseHalfBoardSchematicShape(shape) : shape;
	const inner = pose.flipped ? [-kind.inner[1], -kind.inner[0]] as const : kind.inner;
	let shapes = kind.shapes.map(along);
	const stems = [line([-2, 0], [inner[0], 0]), line([inner[1], 0], [2, 0])];
	const [left, right] = pose.flipped ? [ends[1], ends[0]] : ends;
	// The numbers of the pads, above each stem, or to the left of it where the part stands.
	const numberOf = (pin: IBaseHalfBoardSchematicPartPin) => pin.numbers.join(',');
	let contact = kind.contact && { open: kind.contact.open.map(along), closed: kind.contact.closed.map(along), closedAtRest: kind.contact.closedAtRest };
	let light = kind.light && { ...kind.light, polygon: kind.light.polygon.map(point => (pose.flipped ? [-point[0], point[1]] : point) as BaseHalfBoardVec2) };
	let motor = kind.motor;
	let body: BaseHalfBoardSchematicBox = [-Math.max(Math.abs(inner[0]), 0.2), -kind.half, Math.max(Math.abs(inner[1]), 0.2), kind.half];
	let numbers: BaseHalfBoardSchematicShape[];
	let pinsAt: { at: BaseHalfBoardVec2; base: BaseHalfBoardVec2; direction: BaseHalfBoardSchematicDirection }[];
	if (pose.upright) {
		shapes = shapes.map(standUp);
		shapes.push(...stems.map(standUp));
		contact = contact && { open: contact.open.map(standUp), closed: contact.closed.map(standUp), closedAtRest: contact.closedAtRest };
		light = light && { ...light, polygon: light.polygon.map(point => [-point[1], point[0]] as BaseHalfBoardVec2) };
		body = [-body[3], body[0], -body[1], body[2]];
		numbers = [text(numberOf(left), -0.25, -1.35, 'right', 'pin number'), text(numberOf(right), -0.25, 1.65, 'right', 'pin number')];
		pinsAt = [{ at: [0, -2], base: [0, inner[0]], direction: 'up' }, { at: [0, 2], base: [0, inner[1]], direction: 'down' }];
	} else {
		shapes.push(...stems);
		numbers = [text(numberOf(left), -1.5, -0.2, 'center', 'pin number'), text(numberOf(right), 1.5, -0.2, 'center', 'pin number')];
		pinsAt = [{ at: [-2, 0], base: [inner[0], 0], direction: 'left' }, { at: [2, 0], base: [inner[1], 0], direction: 'right' }];
	}
	const texts = twoEndedTexts(part, pose.upright, pose.upright ? Math.abs(body[0]) : kind.half, !!motor);
	if (motor) {
		// The speed is written on the line kept for it, after the last of the texts.
		const last = texts[texts.length - 1];
		const height = BASEHALF_SCHEMATIC_TEXT.normal.height;
		motor = pose.upright
			? { ...motor, text: [Math.abs(body[0]) + 0.45, (last?.kind === 'text' ? last.at[1] : 0) + BASEHALF_SCHEMATIC_LINE], align: 'left' }
			: { ...motor, text: [0, kind.half + 0.3 + height + (texts.length - 1) * BASEHALF_SCHEMATIC_LINE], align: 'center' };
	}
	return finish(part, {
		shapes: [...shapes, ...numbers, ...texts],
		pins: [{ pin: left, ...pinsAt[0] }, { pin: right, ...pinsAt[1] }],
		body, light, motor, contact
	});
}

/** A test point: a small circle at the end of its pin, which points to the left. */
export function baseHalfBoardSchematicTestPoint(part: IBaseHalfBoardSchematicPart, direction: BaseHalfBoardSchematicDirection): IBaseHalfBoardSchematicSymbol {
	const pin = part.pins[0];
	// Lying with its pin to the left, or standing with it on top or at the bottom.
	const at: BaseHalfBoardVec2 = direction === 'left' ? [-1, 0] : direction === 'right' ? [1, 0] : direction === 'up' ? [0, -1] : [0, 1];
	const base: BaseHalfBoardVec2 = [Math.sign(at[0]) * 0.35, Math.sign(at[1]) * 0.35];
	const sideways = direction === 'left' || direction === 'right';
	const lines = [part.name, ...baseHalfBoardSchematicValueLines(part.part.value)];
	const height = BASEHALF_SCHEMATIC_TEXT.normal.height;
	const texts = sideways
		? lines.map((value, index) => text(value, 0, -0.55 - (lines.length - 1 - index) * BASEHALF_SCHEMATIC_LINE, 'center', index === 0 ? 'name' : 'value'))
		: lines.map((value, index) => text(value, 0.6, -((lines.length - 1) * BASEHALF_SCHEMATIC_LINE) / 2 + height / 2 + index * BASEHALF_SCHEMATIC_LINE, 'left', index === 0 ? 'name' : 'value'));
	const numberAt: BaseHalfBoardVec2 = sideways ? [(at[0] + base[0]) / 2, 0.75] : [-0.25, (at[1] + base[1]) / 2 + 0.2];
	return finish(part, {
		shapes: [circle(0, 0, 0.35), line(base, at), text(pin.numbers.join(','), numberAt[0], numberAt[1], sideways ? 'center' : 'right', 'pin number'), ...texts],
		pins: [{ pin, at, base, direction }],
		body: [-0.35, -0.35, 0.35, 0.35]
	});
}

//#endregion

//#region Parts of three pins

/** The pin of a transistor that a branch reaches it by, and the two it goes on from: its gate or base, then the one on top and the one below. */
export function baseHalfBoardSchematicTransistorPins(part: IBaseHalfBoardSchematicPart): { readonly control: IBaseHalfBoardSchematicPartPin; readonly top: IBaseHalfBoardSchematicPartPin; readonly bottom: IBaseHalfBoardSchematicPartPin } | undefined {
	const named = (name: string) => part.pins.find(pin => pin.name.toUpperCase() === name);
	switch (part.is) {
		case 'N-channel MOSFET': { const [g, d, s] = [named('G'), named('D'), named('S')]; return g && d && s ? { control: g, top: d, bottom: s } : undefined; }
		case 'P-channel MOSFET': { const [g, d, s] = [named('G'), named('D'), named('S')]; return g && d && s ? { control: g, top: s, bottom: d } : undefined; }
		case 'NPN transistor': { const [b, c, e] = [named('B'), named('C'), named('E')]; return b && c && e ? { control: b, top: c, bottom: e } : undefined; }
		case 'PNP transistor': { const [b, c, e] = [named('B'), named('C'), named('E')]; return b && c && e ? { control: b, top: e, bottom: c } : undefined; }
	}
	// A transistor whose pins have no names: its pads in their order.
	const [first, second, third] = part.pins;
	return first && second && third ? { control: first, top: second, bottom: third } : undefined;
}

/**
 * A transistor with its gate or base to the left, its other two pins one up
 * and one down, at (-2, 0), (1, -2), and (1, 2): an N-channel MOSFET's drain
 * on top and its source below, a P-channel's the other way round, an NPN
 * transistor's collector on top, a PNP's emitter.
 */
export function baseHalfBoardSchematicTransistor(part: IBaseHalfBoardSchematicPart): IBaseHalfBoardSchematicSymbol {
	const pins = baseHalfBoardSchematicTransistorPins(part)!;
	const shapes: BaseHalfBoardSchematicShape[] = [];
	const mos = part.is === 'N-channel MOSFET' || part.is === 'P-channel MOSFET';
	if (mos) {
		shapes.push(circle(0.2, 0, 1.3));
		// The gate, and the channel in three pieces: a MOSFET that conducts when its gate is driven.
		shapes.push(line([-2, 0], [-0.6, 0]), line([-0.6, -0.7], [-0.6, 0.7]));
		shapes.push(line([-0.3, -0.8], [-0.3, -0.4]), line([-0.3, -0.2], [-0.3, 0.2]), line([-0.3, 0.4], [-0.3, 0.8]));
		shapes.push(line([-0.3, -0.6], [1, -0.6], [1, -2]), line([-0.3, 0.6], [1, 0.6], [1, 2]), line([-0.3, 0], [1, 0], [1, 0.6]));
		// Its arrow points into the channel for an N-channel part, out of it for a P-channel part.
		shapes.push(part.is === 'N-channel MOSFET' ? arrowhead([0.4, 0], [-0.25, 0]) : arrowhead([-0.25, 0], [0.4, 0]));
	} else {
		shapes.push(circle(0.25, 0, 1.3));
		shapes.push(line([-2, 0], [-0.5, 0]), line([-0.5, -0.65], [-0.5, 0.65]));
		shapes.push(line([-0.5, -0.3], [1, -1], [1, -2]), line([-0.5, 0.3], [1, 1], [1, 2]));
		// The emitter's arrow points out for NPN, in for PNP.
		shapes.push(part.is === 'PNP transistor' ? arrowhead([1, -1], [-0.3, -0.39]) : arrowhead([-0.5, 0.3], [0.85, 0.93]));
	}
	shapes.push(
		text(pins.control.numbers.join(','), -1.5, -0.2, 'center', 'pin number'),
		text(pins.top.numbers.join(','), 0.75, -1.55, 'right', 'pin number'),
		text(pins.bottom.numbers.join(','), 0.75, 1.85, 'right', 'pin number')
	);
	const lines = [part.name, ...baseHalfBoardSchematicValueLines(part.part.value)];
	const height = BASEHALF_SCHEMATIC_TEXT.normal.height;
	lines.forEach((value, index) => shapes.push(text(value, 1.75, -((lines.length - 1) * BASEHALF_SCHEMATIC_LINE) / 2 + height / 2 + index * BASEHALF_SCHEMATIC_LINE, 'left', index === 0 ? 'name' : 'value')));
	return finish(part, {
		shapes,
		pins: [
			{ pin: pins.control, at: [-2, 0], base: [mos ? -0.6 : -0.5, 0], direction: 'left' },
			{ pin: pins.top, at: [1, -2], base: [1, mos ? -0.6 : -1], direction: 'up' },
			{ pin: pins.bottom, at: [1, 2], base: [1, mos ? 0.6 : 1], direction: 'down' }
		],
		body: [-1.1, -1.3, 1.5, 1.3]
	});
}

/** The point of an arc about `at` of `radius` at `degrees`, counter to the clock from `x` as the sheet is seen, `y` downward. */
function onArc(at: BaseHalfBoardVec2, radius: number, degrees: number): BaseHalfBoardVec2 {
	const turn = degrees * Math.PI / 180;
	return [at[0] + radius * Math.cos(turn), at[1] - radius * Math.sin(turn)];
}

/** A point a quarter of a step from a point of an arc at `degrees`, along it: toward its greater angles for `way` 1, its lesser for -1. */
function alongArc(point: BaseHalfBoardVec2, degrees: number, way: 1 | -1): BaseHalfBoardVec2 {
	const turn = degrees * Math.PI / 180;
	return [point[0] - way * 0.25 * Math.sin(turn), point[1] - way * 0.25 * Math.cos(turn)];
}

/** Where a servo's arm turns, in its box: the middle of the arc of its travel. */
const SERVO_PIVOT: BaseHalfBoardVec2 = [2, 0.55];

/**
 * A servo's body (D195): a box of four steps with its arm on its pivot and
 * the arc of its travel, an arrow at each end of it, by which it is told
 * apart from a motor that turns on: a servo goes to an angle and holds it.
 */
function servoBody(): BaseHalfBoardSchematicShape[] {
	const pivot = SERVO_PIVOT;
	const [from, to] = [onArc(pivot, 0.65, 35), onArc(pivot, 0.65, 145)];
	return [
		rect(-1, -2, 3, 2),
		arc(pivot[0], pivot[1], 0.65, 35, 145), arrowhead(alongArc(from, 35, 1), from, 0.25, 0.12), arrowhead(alongArc(to, 145, -1), to, 0.25, 0.12),
		line(pivot, onArc(pivot, 0.55, 60)), circle(pivot[0], pivot[1], 0.12, true)
	];
}

/**
 * A potentiometer standing, its ends on top and below and its wiper, pad 2,
 * to the left; or a servo, a box with its signal to the left, its supply on
 * top, and its ground below, each of its three wires named inside it as a
 * box names its pins (D195).
 */
export function baseHalfBoardSchematicThreeEnded(part: IBaseHalfBoardSchematicPart): IBaseHalfBoardSchematicSymbol {
	const byName = (name: string) => part.pins.find(pin => pin.name.toUpperCase() === name);
	const lines = [part.name, ...baseHalfBoardSchematicValueLines(part.part.value)];
	const height = BASEHALF_SCHEMATIC_TEXT.normal.height;
	const shapes: BaseHalfBoardSchematicShape[] = [];
	let left: IBaseHalfBoardSchematicPartPin, top: IBaseHalfBoardSchematicPartPin, bottom: IBaseHalfBoardSchematicPartPin;
	let motor: IDrawn['motor'];
	let body: BaseHalfBoardSchematicBox;
	if (part.is === 'servo') {
		left = byName('SIG') ?? part.pins[0];
		top = byName('VCC') ?? part.pins[1];
		bottom = byName('GND') ?? part.pins[2];
		shapes.push(...servoBody(), line([-2, 0], [-1, 0]), line([1, -3], [1, -2]), line([1, 2], [1, 3]));
		body = [-1, -2, 3, 2];
		lines.push('');
		motor = { at: SERVO_PIVOT, radius: 0.9, text: [3.45, 0], align: 'left' };
		// Its wires' names inside its box at their pins, and their numbers on their stems, as a box has them.
		const small = BASEHALF_SCHEMATIC_TEXT.small;
		shapes.push(
			text(left.name, -0.7, height / 2, 'left', 'pin name'), text(top.name, 1, -2 + 0.3 + height, 'center', 'pin name'), text(bottom.name, 1, 2 - 0.3, 'center', 'pin name'),
			text(left.numbers.join(','), -1.5, -0.15, 'center', 'pin number'),
			text(top.numbers.join(','), 1.2, -2.5 + small.height / 2, 'left', 'pin number'),
			text(bottom.numbers.join(','), 1.2, 2.5 + small.height / 2, 'left', 'pin number')
		);
	} else {
		top = part.pins.find(pin => pin.numbers.includes('1')) ?? part.pins[0];
		left = part.pins.find(pin => pin.numbers.includes('2')) ?? part.pins[1];
		bottom = part.pins.find(pin => pin !== top && pin !== left) ?? part.pins[2];
		shapes.push(rect(-0.4, -1, 0.4, 1), line([0, -2], [0, -1]), line([0, 1], [0, 2]), line([-2, 0], [-0.75, 0]), arrowhead([-2, 0], [-0.42, 0], 0.33));
		body = [-0.4, -1, 0.4, 1];
		shapes.push(
			text(left.numbers.join(','), -1.5, -0.2, 'center', 'pin number'),
			text(top.numbers.join(','), -0.25, -1.35, 'right', 'pin number'),
			text(bottom.numbers.join(','), -0.25, 1.65, 'right', 'pin number')
		);
	}
	const x = body[2] + 0.45;
	lines.forEach((value, index) => {
		if (value) {
			shapes.push(text(value, x, -((lines.length - 1) * BASEHALF_SCHEMATIC_LINE) / 2 + height / 2 + index * BASEHALF_SCHEMATIC_LINE, 'left', index === 0 ? 'name' : 'value'));
		}
	});
	if (motor) {
		motor = { ...motor, text: [x, -((lines.length - 1) * BASEHALF_SCHEMATIC_LINE) / 2 + height / 2 + (lines.length - 1) * BASEHALF_SCHEMATIC_LINE] };
	}
	const servo = part.is === 'servo';
	return finish(part, {
		shapes,
		pins: [
			{ pin: left, at: [-2, 0], base: [servo ? -1 : -0.42, 0], direction: 'left' },
			{ pin: top, at: servo ? [1, -3] : [0, -2], base: servo ? [1, -2] : [0, -1], direction: 'up' },
			{ pin: bottom, at: servo ? [1, 3] : [0, 2], base: servo ? [1, 2] : [0, 1], direction: 'down' }
		],
		body, motor
	});
}

/**
 * A crystal of three pins, or of four whose case pads are one pin: its
 * crystal across, and its case below, as a resonator with its middle pin to
 * the ground has it. Its name and its value stand above it, clear of the
 * ground's flag at the end of its case (D195).
 */
export function baseHalfBoardSchematicResonator(part: IBaseHalfBoardSchematicPart, ground: ReadonlySet<string>): IBaseHalfBoardSchematicSymbol {
	const kase = part.pins.find(pin => pin.net !== undefined && ground.has(pin.net)) ?? part.pins[1];
	const [left, right] = part.pins.filter(pin => pin !== kase);
	const shapes: BaseHalfBoardSchematicShape[] = [
		line([-0.6, -0.7], [-0.6, 0.7]), line([0.6, -0.7], [0.6, 0.7]), rect(-0.3, -0.6, 0.3, 0.6),
		line([-2, 0], [-0.6, 0]), line([0.6, 0], [2, 0]), line([0, 0.6], [0, 2]),
		text(left.numbers.join(','), -1.5, -0.2, 'center', 'pin number'), text(right.numbers.join(','), 1.5, -0.2, 'center', 'pin number'),
		text(kase.numbers.join(','), -0.25, 1.65, 'right', 'pin number')
	];
	const lines = [part.name, ...baseHalfBoardSchematicValueLines(part.part.value)];
	lines.forEach((value, index) => shapes.push(text(value, 0, -1.0 - (lines.length - 1 - index) * BASEHALF_SCHEMATIC_LINE, 'center', index === 0 ? 'name' : 'value')));
	return finish(part, {
		shapes,
		pins: [{ pin: left, at: [-2, 0], base: [-0.6, 0], direction: 'left' }, { pin: right, at: [2, 0], base: [0.6, 0], direction: 'right' }, { pin: kase, at: [0, 2], base: [0, 0.6], direction: 'down' }],
		body: [-0.6, -0.7, 0.6, 0.7]
	});
}

//#endregion

//#region Boxes

/** The width and the height a sensor's mark takes in its box, in steps. */
export const SENSOR_MARK = 1.8;

/** The width a display's panel takes in its box, in steps: its height is the panel's shape's (D207). */
export const DISPLAY_PANEL = 6;

/** The columns of a display's panel, whose shape its room in the box keeps. */
export const BASEHALF_SCHEMATIC_DISPLAY_COLUMNS = 128;

/** The rows of a display's panel, for a part that is one (D207). */
export function baseHalfBoardSchematicDisplayRows(part: IBaseHalfBoardSchematicPart): number | undefined {
	const model = part.part.model;
	return model?.is === 'ssd1306' ? model.rows : undefined;
}

/** What a sensor's model says it senses, with the unit of a quantity the run does not work out (D210), where it says one the schematic draws. */
function senseOf(part: IBaseHalfBoardSchematicPart): { readonly senses: BaseHalfBoardSensorQuantity; readonly unit?: string } | undefined {
	const model = part.part.model;
	return model?.is === 'sensor' ? { senses: model.senses, ...model.unit !== undefined ? { unit: model.unit } : {} } : undefined;
}

/**
 * The mark of what a sensor senses, about `at`, within a square of
 * {@link SENSOR_MARK} (D195): an acceleration an arrow with g beside it, a
 * rotation an arc with its arrow, a distance a measure between two bars,
 * and a force an arrow onto a plate; a temperature, which the run works
 * out, its unit, degrees Celsius; a quantity the run does not work out,
 * which a run is given, its unit over the word `given` (D210). None where
 * its model says none.
 */
export function baseHalfBoardSchematicSensorMark(senses: BaseHalfBoardSensorQuantity | undefined, at: BaseHalfBoardVec2, unit?: string): BaseHalfBoardSchematicShape[] {
	const [x, y] = at;
	if (senses === 'temperature') {
		return [text('\u00b0C', x, y + 0.2, 'center', 'sign')];
	}
	if (senses !== undefined && !(BASEHALF_BOARD_SENSED_QUANTITIES as readonly string[]).includes(senses)) {
		// Its unit as its data sheet writes it, and under it that the run is given what it reads.
		return [text(unit ?? '', x, y - 0.05, 'center', 'sign'), text('given', x, y + 0.75, 'center', 'sign', 'small')];
	}
	switch (senses) {
		case 'acceleration':
			return [line([x - 0.3, y + 0.7], [x - 0.3, y - 0.55]), arrowhead([x - 0.3, y + 0.7], [x - 0.3, y - 0.75]), text('g', x + 0.35, y + 0.2, 'center', 'sign')];
		case 'rotation': {
			// The arrow at the end of the arc goes on the way the arc goes.
			const end = onArc(at, 0.6, 320);
			return [arc(x, y, 0.6, 40, 320), arrowhead(alongArc(end, 320, -1), end, 0.25, 0.12)];
		}
		case 'distance':
			return [
				line([x - 0.8, y - 0.5], [x - 0.8, y + 0.5]), line([x + 0.8, y - 0.5], [x + 0.8, y + 0.5]), line([x - 0.55, y], [x + 0.55, y]),
				arrowhead([x, y], [x - 0.8, y], 0.25, 0.12), arrowhead([x, y], [x + 0.8, y], 0.25, 0.12)
			];
		case 'force':
			return [line([x, y - 0.75], [x, y + 0.05]), arrowhead([x, y - 0.75], [x, y + 0.3]), line([x - 0.6, y + 0.35], [x + 0.6, y + 0.35]), line([x - 0.6, y + 0.55], [x + 0.6, y + 0.55])];
		default:
			return [];
	}
}

/** A pin of a box where it stands: its side, and how far along the side from the box's upper left corner, in steps. */
export interface IBaseHalfBoardSchematicBoxPin {
	readonly pin: IBaseHalfBoardSchematicPartPin;
	/** A pin of several pads on top or at the bottom is drawn for one of them. */
	readonly numbers: readonly string[];
	readonly side: BaseHalfBoardSchematicDirection;
	readonly offset: number;
}

/** How long a box's pins are: long enough for their numbers. */
export function baseHalfBoardSchematicStem(pins: readonly { readonly numbers: readonly string[] }[]): number {
	const widest = Math.max(0, ...pins.map(pin => baseHalfBoardSchematicTextWidth(pin.numbers.join(','), 'small')));
	return Math.max(1, Math.ceil(widest + 0.45));
}

/**
 * A box of `width` by `height` steps with its upper left corner at the
 * origin, its pins on its sides where `pins` puts them, each a stem of
 * `stem` steps with its name inside the box and its number on the stem.
 * A box that is a connector has its name above it and its value under it;
 * another has both inside it at its top.
 */
export function baseHalfBoardSchematicBox(part: IBaseHalfBoardSchematicPart, width: number, height: number, pins: readonly IBaseHalfBoardSchematicBoxPin[], stem: number, title: { readonly top: number; readonly rows: number }, driver?: string): IBaseHalfBoardSchematicSymbol {
	const shapes: BaseHalfBoardSchematicShape[] = [rect(0, 0, width, height)];
	const drawn: IDrawn['pins'] = [];
	const small = BASEHALF_SCHEMATIC_TEXT.small;
	const normal = BASEHALF_SCHEMATIC_TEXT.normal;
	for (const { pin, numbers, side, offset } of pins) {
		const number = numbers.join(',');
		let at: BaseHalfBoardVec2, base: BaseHalfBoardVec2;
		switch (side) {
			case 'left':
				base = [0, offset]; at = [-stem, offset];
				shapes.push(text(pin.name, 0.3, offset + normal.height / 2, 'left', 'pin name'), text(number, -stem / 2, offset - 0.15, 'center', 'pin number'));
				break;
			case 'right':
				base = [width, offset]; at = [width + stem, offset];
				shapes.push(text(pin.name, width - 0.3, offset + normal.height / 2, 'right', 'pin name'), text(number, width + stem / 2, offset - 0.15, 'center', 'pin number'));
				break;
			case 'up':
				base = [offset, 0]; at = [offset, -stem];
				shapes.push(text(pin.name, offset, 0.3 + normal.height, 'center', 'pin name'), text(number, offset + 0.2, -stem / 2 + small.height / 2, 'left', 'pin number'));
				break;
			case 'down':
				base = [offset, height]; at = [offset, height + stem];
				shapes.push(text(pin.name, offset, height - 0.3, 'center', 'pin name'), text(number, offset + 0.2, height + stem / 2 + small.height / 2, 'left', 'pin number'));
				break;
		}
		shapes.push(line(base, at));
		drawn.push({ pin: { ...pin, numbers }, at, base, direction: side });
	}
	const lines = [part.name, ...baseHalfBoardSchematicValueLines(part.part.value)];
	let motor: IDrawn['motor'];
	let panel: IDrawn['panel'];
	const panelRows = baseHalfBoardSchematicDisplayRows(part);
	if (panelRows !== undefined) {
		// A display's room for its panel, under its title and between the names of its pins at its sides, its middle in what is left (D207).
		const names = (side: BaseHalfBoardSchematicDirection) => Math.max(0, ...pins.filter(each => each.side === side).map(each => baseHalfBoardSchematicTextWidth(each.pin.name, 'normal') + 0.4));
		const titleBottom = title.top + normal.height + (title.rows - 1) * BASEHALF_SCHEMATIC_LINE + normal.descent + 0.2;
		const bottomNames = pins.some(each => each.side === 'down') ? 0.3 + normal.height + 0.2 : 0.2;
		const panelWidth = Math.min(DISPLAY_PANEL, width - 0.6 - names('left') - names('right'), (height - bottomNames - titleBottom) * BASEHALF_SCHEMATIC_DISPLAY_COLUMNS / panelRows);
		const panelHeight = panelWidth * panelRows / BASEHALF_SCHEMATIC_DISPLAY_COLUMNS;
		const middle: BaseHalfBoardVec2 = [(0.3 + names('left') + width - 0.3 - names('right')) / 2, (titleBottom + height - bottomNames) / 2];
		panel = panelWidth > 0 ? [middle[0] - panelWidth / 2, middle[1] - panelHeight / 2, middle[0] + panelWidth / 2, middle[1] + panelHeight / 2] : undefined;
	}
	if (part.is === 'sensor') {
		// The mark of what it senses, under its title and beside the names of the pins on its left (D195).
		const leftNames = Math.max(0, ...pins.filter(each => each.side === 'left').map(each => baseHalfBoardSchematicTextWidth(each.pin.name, 'normal') + 0.4));
		const titleBottom = title.top + normal.height + (title.rows - 1) * BASEHALF_SCHEMATIC_LINE + normal.descent;
		const bottomNames = pins.some(each => each.side === 'down') ? 0.3 + normal.height + 0.1 : 0;
		const sense = senseOf(part);
		shapes.push(...baseHalfBoardSchematicSensorMark(sense?.senses, [0.3 + leftNames + SENSOR_MARK / 2, (titleBottom + height - bottomNames) / 2], sense?.unit));
	}
	if (part.is === 'connector' || part.is === 'stepper motor') {
		// A connector's name stands above it and its value under it.
		shapes.push(text(part.name, width / 2, -0.4, 'center', 'name'));
		lines.slice(1).forEach((value, index) => shapes.push(text(value, width / 2, height + 0.4 + normal.height + index * BASEHALF_SCHEMATIC_LINE, 'center', 'value')));
		if (part.is === 'stepper motor') {
			// Its motor in the box, away from its pins, with the line under its value kept for its speed.
			const onLeft = pins.some(pin => pin.side === 'left');
			const middle: BaseHalfBoardVec2 = [onLeft ? width - 1.6 : 1.6, height / 2];
			shapes.push(circle(middle[0], middle[1], 1.1), text('M', middle[0], middle[1] + normal.height / 2, 'center', 'sign'));
			motor = { at: middle, radius: 1.4, text: [width / 2, height + 0.4 + normal.height + (lines.length - 1) * BASEHALF_SCHEMATIC_LINE], align: 'center', ...(driver !== undefined ? { of: driver } : {}) };
		}
	} else {
		// Inside the box, in the rows kept for them at its top, under the names of the pins on top.
		lines.slice(0, title.rows).forEach((value, index) => shapes.push(text(value, width / 2, title.top + normal.height + index * BASEHALF_SCHEMATIC_LINE, 'center', index === 0 ? 'name' : 'value')));
	}
	return finish(part, { shapes, pins: drawn, body: [0, 0, width, height], motor, panel });
}

//#endregion
