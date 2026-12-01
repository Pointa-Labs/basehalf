/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardVec2 } from './basehalfBoardFormat.js';

/**
 * A board's schematic as BaseHalf lays it out (docs/specs/schematic.md):
 * the symbols of its parts, the wires and labels of its signal nets, and the
 * flags of its power and ground, all on the sheet. The sheet is measured in
 * steps, the 2.54 mm that pins of a schematic stand apart by, `x` to the
 * right and `y` downward, with its upper left corner at the origin. Every
 * shape is where it is drawn: the window, the picture, and the SVG draw the
 * same list.
 */

/** What a part is drawn as: the symbol of its kind (docs/specs/schematic.md, "Symbols"). */
export type BaseHalfBoardSchematicKind =
	| 'resistor' | 'capacitor' | 'polarized capacitor' | 'inductor' | 'crystal' | 'fuse' | 'potentiometer' | 'thermistor' | 'heater' | 'lamp'
	| 'diode' | 'Zener diode' | 'light'
	| 'NPN transistor' | 'PNP transistor' | 'N-channel MOSFET' | 'P-channel MOSFET'
	| 'push button' | 'switch'
	| 'battery' | 'DC motor' | 'stepper motor' | 'servo'
	| 'test point'
	| 'regulator' | 'H-bridge' | 'step driver' | 'microcontroller' | 'logic' | 'sensor' | 'chip' | 'connector';

/** Which way a pin points out of its symbol, or a flag or a label out of its pin. */
export type BaseHalfBoardSchematicDirection = 'left' | 'right' | 'up' | 'down';

/** A box on the sheet: its least `x` and `y`, then its most. */
export type BaseHalfBoardSchematicBox = readonly [number, number, number, number];

/** The two sizes of type: what most texts are written in, and the pins' numbers. */
export type BaseHalfBoardSchematicTextSize = 'normal' | 'small';

/** What a text says of its symbol, by which a view draws it. */
export type BaseHalfBoardSchematicTextRole = 'name' | 'value' | 'pin name' | 'pin number' | 'sign';

export type BaseHalfBoardSchematicShape =
	/** A line through its points. */
	| { readonly kind: 'line'; readonly points: readonly BaseHalfBoardVec2[] }
	/** A closed polygon, filled with the colour of its lines or drawn as its outline. */
	| { readonly kind: 'polygon'; readonly points: readonly BaseHalfBoardVec2[]; readonly fill: boolean }
	| { readonly kind: 'circle'; readonly at: BaseHalfBoardVec2; readonly radius: number; readonly fill: boolean }
	/** A piece of a circle from one angle to another, in degrees counter to the clock from `x` as the sheet is seen, `y` downward. */
	| { readonly kind: 'arc'; readonly at: BaseHalfBoardVec2; readonly radius: number; readonly from: number; readonly to: number }
	/** A text whose baseline starts, is centred, or ends at `at`, as `align` says. */
	| { readonly kind: 'text'; readonly text: string; readonly at: BaseHalfBoardVec2; readonly size: BaseHalfBoardSchematicTextSize; readonly align: 'left' | 'center' | 'right'; readonly role: BaseHalfBoardSchematicTextRole };

/** A pin of a symbol on the sheet. */
export interface IBaseHalfBoardSchematicPin {
	/** The pin as a net of the file writes it: `U1.VIN`, `R1.2`. */
	readonly pin: string;
	/** Its name as the file gives it, or the number of its pad. */
	readonly name: string;
	/** The numbers of the pads it is drawn for. */
	readonly numbers: readonly string[];
	/** Its end, where a wire, a flag, or a label meets it. */
	readonly at: BaseHalfBoardVec2;
	/** Where its stem meets the body. */
	readonly base: BaseHalfBoardVec2;
	readonly direction: BaseHalfBoardSchematicDirection;
	/** The net it is in; nothing for a pin in no net. */
	readonly net?: string;
	/** Whether the file leaves it `open`: it has the cross of a pin left without a connection. */
	readonly open: boolean;
}

export interface IBaseHalfBoardSchematicSymbol {
	readonly part: string;
	readonly is: BaseHalfBoardSchematicKind;
	/** The body, which a click on the symbol meets. */
	readonly body: BaseHalfBoardSchematicBox;
	/** All of it: the body, the pins, the texts, and the flags of its pins. */
	readonly place: BaseHalfBoardSchematicBox;
	/** What is drawn of it at rest, in its order. */
	readonly shapes: readonly BaseHalfBoardSchematicShape[];
	readonly pins: readonly IBaseHalfBoardSchematicPin[];
	/** For a light: what is filled while it is lit, the middle of its glow, and the glow's reach. */
	readonly light?: { readonly polygon: readonly BaseHalfBoardVec2[]; readonly at: BaseHalfBoardVec2; readonly radius: number };
	/**
	 * For a motor, a stepper motor, and a servo: the circle an arrow of its
	 * turning is drawn around, and where its speed or its angle is written,
	 * as a text's baseline is placed; `of` names the part whose run turns it
	 * where that is another, as the step driver of a stepper motor.
	 */
	readonly motor?: { readonly at: BaseHalfBoardVec2; readonly radius: number; readonly text: BaseHalfBoardVec2; readonly align: 'left' | 'center' | 'right'; readonly of?: string };
	/** For a switch: its moving contact as it is drawn open and closed, which is drawn by its state and not among `shapes`; whether it is closed at rest. */
	readonly contact?: { readonly open: readonly BaseHalfBoardSchematicShape[]; readonly closed: readonly BaseHalfBoardSchematicShape[]; readonly closedAtRest: boolean };
	/** For a display: the room in its box, under its title and between its pins' names, where its panel's pixels are drawn while the board runs (D207). */
	readonly panel?: BaseHalfBoardSchematicBox;
}

/** A wire of a signal net: a line through its points, each piece across or along the sheet. */
export interface IBaseHalfBoardSchematicWire {
	readonly net: string;
	readonly points: readonly BaseHalfBoardVec2[];
}

/** A net's name at a pin or at the end of a wire, which joins what no wire joins. */
export interface IBaseHalfBoardSchematicLabel {
	readonly net: string;
	/** Where it touches its wire or its pin. */
	readonly at: BaseHalfBoardVec2;
	/** The way the name goes from there. */
	readonly direction: BaseHalfBoardSchematicDirection;
	readonly box: BaseHalfBoardSchematicBox;
	/** The shapes it is drawn with: its outline and its name. */
	readonly shapes: readonly BaseHalfBoardSchematicShape[];
}

/** The sign of a power or a ground net at a pin. */
export interface IBaseHalfBoardSchematicFlag {
	readonly net: string;
	readonly kind: 'power' | 'ground';
	/** The pin it stands at, as a net writes it. */
	readonly pin: string;
	readonly at: BaseHalfBoardVec2;
	readonly direction: BaseHalfBoardSchematicDirection;
	readonly box: BaseHalfBoardSchematicBox;
	readonly shapes: readonly BaseHalfBoardSchematicShape[];
}

/** The place where a running board's voltage of a net is written. */
export interface IBaseHalfBoardSchematicTag {
	readonly net: string;
	/** The left end of the baseline of its text. */
	readonly at: BaseHalfBoardVec2;
	readonly box: BaseHalfBoardSchematicBox;
}

export interface IBaseHalfBoardSchematic {
	/** The width and the height of the sheet, in steps. */
	readonly size: BaseHalfBoardVec2;
	/** In the order of the file's parts. */
	readonly symbols: readonly IBaseHalfBoardSchematicSymbol[];
	readonly wires: readonly IBaseHalfBoardSchematicWire[];
	/** The dots where three wires or more of a net meet. */
	readonly junctions: readonly { readonly net: string; readonly at: BaseHalfBoardVec2 }[];
	readonly labels: readonly IBaseHalfBoardSchematicLabel[];
	readonly flags: readonly IBaseHalfBoardSchematicFlag[];
	readonly tags: readonly IBaseHalfBoardSchematicTag[];
	/** The nets of power and of ground, which have flags and no wire. */
	readonly power: readonly string[];
	readonly ground: readonly string[];
}

/**
 * The type: a text's capitals are this many steps high, it goes down this
 * far below its baseline, and each letter takes this much of its width, in
 * each of the two sizes. They are the proportions of a type of dots five
 * wide and seven high with a dot between letters, which the picture draws,
 * and of a font of one width, which the window and the SVG draw.
 */
export const BASEHALF_SCHEMATIC_TEXT: Readonly<Record<BaseHalfBoardSchematicTextSize, { readonly dot: number; readonly height: number; readonly descent: number; readonly advance: number }>> = {
	normal: { dot: 1 / 12, height: 7 / 12, descent: 2 / 12, advance: 6 / 12 },
	small: { dot: 1 / 16, height: 7 / 16, descent: 2 / 16, advance: 6 / 16 }
};

/** The widest a motor's speed or a servo's angle is written, which its symbol keeps room for. */
export const BASEHALF_SCHEMATIC_MOTION_TEXT = '-1230 rpm';

/** The box a text takes. */
export function baseHalfBoardSchematicTextBox(text: string, at: BaseHalfBoardVec2, size: BaseHalfBoardSchematicTextSize, align: 'left' | 'center' | 'right'): BaseHalfBoardSchematicBox {
	const type = BASEHALF_SCHEMATIC_TEXT[size];
	const width = Math.max(0, [...text].length * type.advance - type.dot);
	const left = align === 'left' ? at[0] : align === 'center' ? at[0] - width / 2 : at[0] - width;
	return [left, at[1] - type.height, left + width, at[1] + type.descent];
}

/** The width of a text. */
export function baseHalfBoardSchematicTextWidth(text: string, size: BaseHalfBoardSchematicTextSize): number {
	const type = BASEHALF_SCHEMATIC_TEXT[size];
	return Math.max(0, [...text].length * type.advance - type.dot);
}

/** The box around boxes, or nothing for none. */
export function baseHalfBoardSchematicBoxOf(boxes: Iterable<BaseHalfBoardSchematicBox>): BaseHalfBoardSchematicBox | undefined {
	let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
	for (const box of boxes) {
		x1 = Math.min(x1, box[0]); y1 = Math.min(y1, box[1]);
		x2 = Math.max(x2, box[2]); y2 = Math.max(y2, box[3]);
	}
	return Number.isFinite(x1) ? [x1, y1, x2, y2] : undefined;
}

/** The box around a shape. */
export function baseHalfBoardSchematicShapeBox(shape: BaseHalfBoardSchematicShape): BaseHalfBoardSchematicBox {
	switch (shape.kind) {
		case 'line':
		case 'polygon':
			return baseHalfBoardSchematicBoxOf(shape.points.map(point => [point[0], point[1], point[0], point[1]] as const))!;
		case 'circle':
		case 'arc':
			return [shape.at[0] - shape.radius, shape.at[1] - shape.radius, shape.at[0] + shape.radius, shape.at[1] + shape.radius];
		case 'text':
			return baseHalfBoardSchematicTextBox(shape.text, shape.at, shape.size, shape.align);
	}
}

/** Whether two boxes share more than an edge. */
export function baseHalfBoardSchematicBoxesMeet(one: BaseHalfBoardSchematicBox, other: BaseHalfBoardSchematicBox, margin = 0): boolean {
	return one[0] < other[2] + margin - 1e-9 && other[0] < one[2] + margin - 1e-9 && one[1] < other[3] + margin - 1e-9 && other[1] < one[3] + margin - 1e-9;
}
