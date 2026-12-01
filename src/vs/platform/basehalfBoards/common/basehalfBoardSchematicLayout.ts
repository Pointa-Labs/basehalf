/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardVec2, IBaseHalfBoard } from './basehalfBoardFormat.js';
import {
	BaseHalfBoardSchematicBox,
	BaseHalfBoardSchematicDirection,
	BaseHalfBoardSchematicKind,
	BaseHalfBoardSchematicShape,
	BASEHALF_SCHEMATIC_TEXT,
	baseHalfBoardSchematicBoxesMeet,
	baseHalfBoardSchematicBoxOf,
	baseHalfBoardSchematicShapeBox,
	baseHalfBoardSchematicTextBox,
	baseHalfBoardSchematicTextWidth,
	IBaseHalfBoardSchematic,
	IBaseHalfBoardSchematicFlag,
	IBaseHalfBoardSchematicLabel,
	IBaseHalfBoardSchematicPin,
	IBaseHalfBoardSchematicSymbol,
	IBaseHalfBoardSchematicTag,
	IBaseHalfBoardSchematicWire
} from './basehalfBoardSchematic.js';
import {
	BaseHalfBoardSchematicNetClass,
	baseHalfBoardSchematicParts,
	BASEHALF_SCHEMATIC_TRANSISTORS,
	IBaseHalfBoardSchematicPart,
	IBaseHalfBoardSchematicPartPin,
	isBaseHalfBoardSchematicGroundName,
	isBaseHalfBoardSchematicHead,
	isBaseHalfBoardSchematicPowerName
} from './basehalfBoardSchematicParts.js';
import {
	baseHalfBoardSchematicBox,
	baseHalfBoardSchematicEnds,
	baseHalfBoardSchematicResonator,
	baseHalfBoardSchematicStem,
	baseHalfBoardSchematicTestPoint,
	baseHalfBoardSchematicThreeEnded,
	baseHalfBoardSchematicTransistor,
	baseHalfBoardSchematicTransistorPins,
	baseHalfBoardSchematicTwoEnded,
	baseHalfBoardSchematicValueLines,
	BASEHALF_SCHEMATIC_LINE,
	IBaseHalfBoardSchematicBoxPin,
	mirrorBaseHalfBoardSchematicShape,
	SENSOR_MARK,
	DISPLAY_PANEL,
	BASEHALF_SCHEMATIC_DISPLAY_COLUMNS,
	baseHalfBoardSchematicDisplayRows
} from './basehalfBoardSchematicSymbols.js';

/**
 * The layout of a board's schematic (docs/specs/schematic.md, "The
 * layout"): BaseHalf's own, with no library, and a function of the board
 * alone. Each head, a box or a connector, carries the parts attached to its
 * pins as branches, straight out of each pin; power and ground are flags;
 * a part on power and ground alone stands above the head nearest it on the
 * board; and each head's block stands beside the head it shares the most
 * nets with. What no wire joins is joined by labels of its net's name.
 */

/** The room kept between two things, in steps. */
const GAP = 1;
/** The sheet's margin around what is drawn. */
const MARGIN = 2;
/** A series of parts in a branch goes this deep at most; beyond, a label. */
const DEPTH = 6;
/** The widest a voltage is written: `-12.3 V`. */
const TAG_TEXT = '-12.3 V';

type Box = BaseHalfBoardSchematicBox;
type Vec2 = BaseHalfBoardVec2;

//#region What is drawn, as it is put together

/** Something drawn, being put together: symbols, wires, labels, and flags, which move together. */
class Drawing {
	readonly symbols: IBaseHalfBoardSchematicSymbol[] = [];
	readonly wires: IBaseHalfBoardSchematicWire[] = [];
	readonly labels: IBaseHalfBoardSchematicLabel[] = [];
	readonly flags: IBaseHalfBoardSchematicFlag[] = [];

	add(other: Drawing): this {
		this.symbols.push(...other.symbols);
		this.wires.push(...other.wires);
		this.labels.push(...other.labels);
		this.flags.push(...other.flags);
		return this;
	}

	wire(net: string, ...points: Vec2[]): void {
		// A wire of no length is nothing.
		const kept = points.filter((point, index) => index === 0 || point[0] !== points[index - 1][0] || point[1] !== points[index - 1][1]);
		if (kept.length >= 2) {
			this.wires.push({ net, points: kept });
		}
	}

	/** The box around all of it, or nothing for nothing. */
	box(): Box | undefined {
		return baseHalfBoardSchematicBoxOf([
			...this.symbols.map(symbol => symbol.place),
			...this.wires.map(wire => baseHalfBoardSchematicBoxOf(wire.points.map(point => [point[0], point[1], point[0], point[1]] as const))!),
			...this.labels.map(label => label.box),
			...this.flags.map(flag => flag.box)
		]);
	}

	moved(dx: number, dy: number): Drawing {
		const moved = new Drawing();
		moved.symbols.push(...this.symbols.map(symbol => moveSymbol(symbol, dx, dy)));
		moved.wires.push(...this.wires.map(wire => ({ net: wire.net, points: wire.points.map(point => [point[0] + dx, point[1] + dy] as const) })));
		moved.labels.push(...this.labels.map(label => ({ ...label, at: [label.at[0] + dx, label.at[1] + dy] as const, box: moveBox(label.box, dx, dy), shapes: label.shapes.map(shape => moveShape(shape, dx, dy)) })));
		moved.flags.push(...this.flags.map(flag => ({ ...flag, at: [flag.at[0] + dx, flag.at[1] + dy] as const, box: moveBox(flag.box, dx, dy), shapes: flag.shapes.map(shape => moveShape(shape, dx, dy)) })));
		return moved;
	}

	/** The same mirrored from left to right about `x = 0`: texts keep reading from left to right. */
	mirrored(): Drawing {
		const mirrored = new Drawing();
		mirrored.symbols.push(...this.symbols.map(mirrorSymbol));
		mirrored.wires.push(...this.wires.map(wire => ({ net: wire.net, points: wire.points.map(point => [-point[0], point[1]] as const) })));
		mirrored.labels.push(...this.labels.map(label => makeLabel(label.net, [-label.at[0], label.at[1]], flipDirection(label.direction))));
		mirrored.flags.push(...this.flags.map(flag => makeFlag(flag.net, flag.kind, flag.pin, [-flag.at[0], flag.at[1]], flipDirection(flag.direction), flag.shapes.some(shape => shape.kind === 'text'))));
		return mirrored;
	}
}

function flipDirection(direction: BaseHalfBoardSchematicDirection): BaseHalfBoardSchematicDirection {
	return direction === 'left' ? 'right' : direction === 'right' ? 'left' : direction;
}

function moveBox(box: Box, dx: number, dy: number): Box {
	return [box[0] + dx, box[1] + dy, box[2] + dx, box[3] + dy];
}

function moveShape(shape: BaseHalfBoardSchematicShape, dx: number, dy: number): BaseHalfBoardSchematicShape {
	const move = (point: Vec2): Vec2 => [point[0] + dx, point[1] + dy];
	switch (shape.kind) {
		case 'line':
		case 'polygon':
			return { ...shape, points: shape.points.map(move) };
		case 'circle':
		case 'arc':
		case 'text':
			return { ...shape, at: move(shape.at) };
	}
}

function moveSymbol(symbol: IBaseHalfBoardSchematicSymbol, dx: number, dy: number): IBaseHalfBoardSchematicSymbol {
	const move = (point: Vec2): Vec2 => [point[0] + dx, point[1] + dy];
	return {
		...symbol,
		body: moveBox(symbol.body, dx, dy),
		place: moveBox(symbol.place, dx, dy),
		shapes: symbol.shapes.map(shape => moveShape(shape, dx, dy)),
		pins: symbol.pins.map(pin => ({ ...pin, at: move(pin.at), base: move(pin.base) })),
		...(symbol.light ? { light: { ...symbol.light, polygon: symbol.light.polygon.map(move), at: move(symbol.light.at) } } : {}),
		...(symbol.motor ? { motor: { ...symbol.motor, at: move(symbol.motor.at), text: move(symbol.motor.text) } } : {}),
		...(symbol.contact ? { contact: { ...symbol.contact, open: symbol.contact.open.map(shape => moveShape(shape, dx, dy)), closed: symbol.contact.closed.map(shape => moveShape(shape, dx, dy)) } } : {}),
		...(symbol.panel ? { panel: moveBox(symbol.panel, dx, dy) } : {})
	};
}

function mirrorSymbol(symbol: IBaseHalfBoardSchematicSymbol): IBaseHalfBoardSchematicSymbol {
	const flip = (point: Vec2): Vec2 => [-point[0], point[1]];
	const flipBox = (box: Box): Box => [-box[2], box[1], -box[0], box[3]];
	return {
		...symbol,
		body: flipBox(symbol.body),
		place: flipBox(symbol.place),
		shapes: symbol.shapes.map(mirrorBaseHalfBoardSchematicShape),
		pins: symbol.pins.map(pin => ({ ...pin, at: flip(pin.at), base: flip(pin.base), direction: flipDirection(pin.direction) })),
		...(symbol.light ? { light: { ...symbol.light, polygon: symbol.light.polygon.map(flip), at: flip(symbol.light.at) } } : {}),
		// A motor's speed is written on its line, which reads from the left on either side of the motor.
		...(symbol.motor ? { motor: { ...symbol.motor, at: flip(symbol.motor.at), text: flip(symbol.motor.text), align: symbol.motor.align === 'left' ? 'right' as const : symbol.motor.align === 'right' ? 'left' as const : 'center' as const } } : {}),
		...(symbol.contact ? { contact: { ...symbol.contact, open: symbol.contact.open.map(mirrorBaseHalfBoardSchematicShape), closed: symbol.contact.closed.map(mirrorBaseHalfBoardSchematicShape) } } : {}),
		// A display's room moves with its box; its pixels are drawn reading from the left on either side.
		...(symbol.panel ? { panel: flipBox(symbol.panel) } : {})
	};
}

//#endregion

//#region Flags and labels

/**
 * The flag of a power or a ground net at a pin's end, pointing the way the
 * pin points (docs/specs/schematic.md, "Power and ground"); `named` writes
 * its net's name, as a power flag always does and a ground flag on a board
 * of more than one ground net.
 */
function makeFlag(net: string, kind: 'power' | 'ground', pin: string, at: Vec2, direction: BaseHalfBoardSchematicDirection, named: boolean): IBaseHalfBoardSchematicFlag {
	// Drawn pointing up from (0, 0), then turned the way it points.
	const shapes: BaseHalfBoardSchematicShape[] = [];
	const height = BASEHALF_SCHEMATIC_TEXT.normal.height;
	if (kind === 'power') {
		shapes.push({ kind: 'line', points: [[0, 0], [0, -0.6]] }, { kind: 'line', points: [[-0.6, -0.6], [0.6, -0.6]] });
	} else {
		shapes.push({ kind: 'line', points: [[0, 0], [0, -0.6]] }, { kind: 'line', points: [[-0.6, -0.6], [0.6, -0.6]] }, { kind: 'line', points: [[-0.4, -0.8], [0.4, -0.8]] }, { kind: 'line', points: [[-0.2, -1.0], [0.2, -1.0]] });
	}
	const turn = (point: Vec2): Vec2 => {
		switch (direction) {
			case 'up': return [at[0] + point[0], at[1] + point[1]];
			case 'down': return [at[0] - point[0], at[1] - point[1]];
			case 'left': return [at[0] + point[1], at[1] - point[0]];
			case 'right': return [at[0] - point[1], at[1] + point[0]];
		}
	};
	const drawn: BaseHalfBoardSchematicShape[] = shapes.map(shape => shape.kind === 'line' ? { kind: 'line', points: shape.points.map(turn) } : shape);
	const reach = kind === 'power' ? 0.6 : 1.0;
	if (named) {
		// The name beyond the bar, upright.
		const beyond = reach + 0.25;
		let textAt: Vec2, align: 'left' | 'center' | 'right';
		switch (direction) {
			case 'up': textAt = [at[0], at[1] - beyond]; align = 'center'; break;
			case 'down': textAt = [at[0], at[1] + beyond + height]; align = 'center'; break;
			case 'left': textAt = [at[0] - beyond, at[1] + height / 2]; align = 'right'; break;
			case 'right': textAt = [at[0] + beyond, at[1] + height / 2]; align = 'left'; break;
		}
		drawn.push({ kind: 'text', text: net, at: textAt, size: 'normal', align, role: 'name' });
	}
	return { net, kind, pin, at, direction, box: baseHalfBoardSchematicBoxOf(drawn.map(baseHalfBoardSchematicShapeBox))!, shapes: drawn };
}

/**
 * A label of a net: its name in a frame whose point touches the wire's end
 * or the pin, going the way `direction` says. A label going up or down
 * stands over or under its end, its name upright.
 */
function makeLabel(net: string, at: Vec2, direction: BaseHalfBoardSchematicDirection): IBaseHalfBoardSchematicLabel {
	const normal = BASEHALF_SCHEMATIC_TEXT.normal;
	const width = baseHalfBoardSchematicTextWidth(net, 'normal');
	const half = 0.45;
	const shapes: BaseHalfBoardSchematicShape[] = [];
	let box: Box;
	switch (direction) {
		case 'right':
		case 'left': {
			const sign = direction === 'right' ? 1 : -1;
			const tip = at[0], shoulder = at[0] + sign * 0.4, end = at[0] + sign * (0.4 + width + 0.5);
			shapes.push({ kind: 'polygon', points: [[tip, at[1]], [shoulder, at[1] - half], [end, at[1] - half], [end, at[1] + half], [shoulder, at[1] + half]], fill: false });
			shapes.push({ kind: 'text', text: net, at: [(shoulder + end) / 2, at[1] + normal.height / 2], size: 'normal', align: 'center', role: 'name' });
			box = [Math.min(tip, end), at[1] - half, Math.max(tip, end), at[1] + half];
			break;
		}
		default: {
			const sign = direction === 'down' ? 1 : -1;
			const near = at[1] + sign * 0.35, far = at[1] + sign * (0.35 + 2 * half);
			const left = at[0] - width / 2 - 0.3, right = at[0] + width / 2 + 0.3;
			shapes.push({ kind: 'polygon', points: [[at[0], at[1]], [Math.min(right, at[0] + 0.35), near], [right, near], [right, far], [left, far], [left, near], [Math.max(left, at[0] - 0.35), near]], fill: false });
			shapes.push({ kind: 'text', text: net, at: [at[0], (near + far) / 2 + normal.height / 2], size: 'normal', align: 'center', role: 'name' });
			box = [left, Math.min(at[1], far), right, Math.max(at[1], far)];
			break;
		}
	}
	return { net, at, direction, box, shapes };
}

//#endregion

//#region The plan: which parts hang from which pin

interface IPinRef {
	readonly part: IBaseHalfBoardSchematicPart;
	readonly pin: IBaseHalfBoardSchematicPartPin;
}

/** A part of two ends that hangs from a branch's wire: up to its power, or down to its ground or to nothing. */
interface IHanger {
	readonly part: IBaseHalfBoardSchematicPart;
	readonly enter: IBaseHalfBoardSchematicPartPin;
	readonly up: boolean;
}

/** What stands in a branch's wire, beyond its hangers: a part of two ends with the branch it goes on with, a transistor by its gate, or a part of three pins at the end. */
type Series =
	| { readonly kind: 'two'; readonly part: IBaseHalfBoardSchematicPart; readonly enter: IBaseHalfBoardSchematicPartPin; readonly exit: IBaseHalfBoardSchematicPartPin; readonly next: IBranch }
	| { readonly kind: 'transistor'; readonly part: IBaseHalfBoardSchematicPart; readonly top: IColumn; readonly bottom: IColumn }
	| { readonly kind: 'three'; readonly part: IBaseHalfBoardSchematicPart };

/** A branch: a signal net drawn from a pin, with what hangs from its wire and what stands in it, and whether it ends in a label. */
interface IBranch {
	readonly net: string;
	readonly hangers: IHanger[];
	readonly series: Series[];
	label: boolean;
}

/** What goes on up or down from a transistor's pin, or from a part of a column: a flag, a label, or the parts of its net, standing. */
interface IColumn {
	readonly pin: IBaseHalfBoardSchematicPartPin;
	readonly members: { readonly part: IBaseHalfBoardSchematicPart; readonly enter: IBaseHalfBoardSchematicPartPin; readonly next: IColumn | undefined }[];
	label: boolean;
}

class Planner {
	readonly claimed = new Set<string>();
	/** For each part that a branch claimed, the head whose branch it is in. */
	readonly claimedBy = new Map<string, string>();

	constructor(
		private readonly pinsOfNet: ReadonlyMap<string, readonly IPinRef[]>,
		private readonly classOf: (net: string | undefined) => BaseHalfBoardSchematicNetClass | undefined,
		private readonly isHead: (part: IBaseHalfBoardSchematicPart) => boolean
	) { }

	/** Whether a part may be taken into a branch by this pin: a transistor by its gate or base, a part of three pins by its wiper or its signal. */
	private entersBy(part: IBaseHalfBoardSchematicPart, pin: IBaseHalfBoardSchematicPartPin): boolean {
		if (BASEHALF_SCHEMATIC_TRANSISTORS.has(part.is)) {
			return baseHalfBoardSchematicTransistorPins(part)?.control === pin;
		}
		if (part.pins.length === 3) {
			if (part.is === 'potentiometer') {
				return pin.numbers.includes('2');
			}
			if (part.is === 'servo') {
				return pin.name.toUpperCase() === 'SIG';
			}
			if (part.is === 'crystal') {
				return pin.net === undefined || this.classOf(pin.net) === 'signal';
			}
		}
		return part.pins.length <= 2;
	}

	branch(net: string, from: IPinRef, head: string, depth: number): IBranch {
		const branch: IBranch = { net, hangers: [], series: [], label: false };
		for (const member of this.pinsOfNet.get(net) ?? []) {
			if (member.part === from.part && member.pin === from.pin) {
				continue;
			}
			const part = member.part;
			if (this.isHead(part) || this.claimed.has(part.name) || !this.entersBy(part, member.pin) || depth >= DEPTH) {
				// The net goes on elsewhere: to a head, or to a part drawn in another branch.
				branch.label = true;
				continue;
			}
			this.claim(part, head);
			if (BASEHALF_SCHEMATIC_TRANSISTORS.has(part.is)) {
				const pins = baseHalfBoardSchematicTransistorPins(part)!;
				branch.series.push({ kind: 'transistor', part, top: this.column(pins.top, part, head, depth + 1), bottom: this.column(pins.bottom, part, head, depth + 1) });
				continue;
			}
			if (part.pins.length === 3) {
				branch.series.push({ kind: 'three', part });
				continue;
			}
			const other = part.pins.find(pin => pin !== member.pin);
			const otherClass = this.classOf(other?.net);
			if (!other || other.net === undefined || otherClass === 'ground' || other.net === net) {
				branch.hangers.push({ part, enter: member.pin, up: false });
			} else if (otherClass === 'power') {
				branch.hangers.push({ part, enter: member.pin, up: true });
			} else {
				branch.series.push({ kind: 'two', part, enter: member.pin, exit: other, next: this.branch(other.net, { part, pin: other }, head, depth + 1) });
			}
		}
		return branch;
	}

	/** What goes on from a pin up or down: the parts of two ends on its net, each standing, and whether the net goes on elsewhere. */
	column(pin: IBaseHalfBoardSchematicPartPin, owner: IBaseHalfBoardSchematicPart, head: string, depth: number): IColumn {
		const column: IColumn = { pin, members: [], label: false };
		if (pin.net === undefined || this.classOf(pin.net) !== 'signal') {
			return column;
		}
		for (const member of this.pinsOfNet.get(pin.net) ?? []) {
			if (member.part === owner && member.pin === pin) {
				continue;
			}
			const part = member.part;
			if (this.isHead(part) || this.claimed.has(part.name) || part.pins.length !== 2 || depth >= DEPTH) {
				column.label = true;
				continue;
			}
			this.claim(part, head);
			const other = part.pins.find(each => each !== member.pin)!;
			const next = other.net !== undefined && this.classOf(other.net) === 'signal' && other.net !== pin.net ? this.column(other, part, head, depth + 1) : undefined;
			column.members.push({ part, enter: member.pin, next });
		}
		return column;
	}

	claim(part: IBaseHalfBoardSchematicPart, head: string): void {
		this.claimed.add(part.name);
		this.claimedBy.set(part.name, head);
	}
}

//#endregion

//#region Drawing branches

/** What the parts of the layout share: what each net is, and where each pin stands on the board. */
interface IContext {
	readonly classOf: (net: string | undefined) => BaseHalfBoardSchematicNetClass | undefined;
	readonly ground: ReadonlySet<string>;
	/** Whether a ground flag writes its net's name: on a board of more than one ground net. */
	readonly groundNamed: boolean;
	/** Where each pin's first pad stands on the board, by the pin as a net writes it. */
	readonly boardOf: ReadonlyMap<string, Vec2>;
	readonly pinsOfNet: ReadonlyMap<string, readonly IPinRef[]>;
	readonly isHead: (part: IBaseHalfBoardSchematicPart) => boolean;
}

class Painter {

	private readonly classOf: IContext['classOf'];
	private readonly ground: ReadonlySet<string>;

	constructor(private readonly context: IContext) {
		this.classOf = context.classOf;
		this.ground = context.ground;
	}

	/** The flag of a pin's net at its end, where its net is power or ground. */
	flagAt(drawing: Drawing, pin: IBaseHalfBoardSchematicPin): boolean {
		const kind = this.classOf(pin.net);
		if (pin.net !== undefined && (kind === 'power' || kind === 'ground')) {
			drawing.flags.push(makeFlag(pin.net, kind, pin.pin, pin.at, pin.direction, kind === 'power' || this.context.groundNamed));
			return true;
		}
		return false;
	}

	/** A part of two ends standing, with `enter` on top or at the bottom, moved so that that end is at `at`. */
	standing(part: IBaseHalfBoardSchematicPart, enter: IBaseHalfBoardSchematicPartPin, enterOnTop: boolean): IBaseHalfBoardSchematicSymbol {
		const ends = baseHalfBoardSchematicEnds(part);
		// The first end is on top unless flipped.
		const flipped = enterOnTop ? ends[0] !== enter : ends[1] !== enter;
		return baseHalfBoardSchematicTwoEnded(part, { upright: true, flipped });
	}

	/** A test point or a part of two ends that hangs from a wire. */
	hanger(hanger: IHanger): { readonly symbol: IBaseHalfBoardSchematicSymbol; readonly enter: IBaseHalfBoardSchematicPin; readonly other: IBaseHalfBoardSchematicPin | undefined } {
		if (hanger.part.pins.length === 1) {
			const symbol = baseHalfBoardSchematicTestPoint(hanger.part, hanger.up ? 'down' : 'up');
			return { symbol, enter: symbol.pins[0], other: undefined };
		}
		const symbol = this.standing(hanger.part, hanger.enter, !hanger.up);
		const enter = symbol.pins.find(pin => pin.pin === hanger.enter.pin)!;
		return { symbol, enter, other: symbol.pins.find(pin => pin !== enter) };
	}

	/**
	 * A branch drawn from a pin's end at the origin to the right: its
	 * hangers along its wire, each in a column of its own, then what stands
	 * in the wire, one row each, and a label where the net goes on elsewhere.
	 */
	branch(branch: IBranch, from = 1): Drawing {
		const drawing = new Drawing();
		const net = branch.net;
		/** Where the next thing may begin, and the places along the wire where something meets it. */
		let cursor = Math.max(1, from);
		let end = 0;
		for (const hanger of branch.hangers) {
			const { symbol, enter, other } = this.hanger(hanger);
			const x = Math.ceil(cursor + (enter.at[0] - symbol.place[0]));
			const placed = moveSymbol(symbol, x - enter.at[0], -enter.at[1]);
			drawing.symbols.push(placed);
			const far = placed.pins.find(pin => pin.pin === other?.pin);
			if (far) {
				if (!this.flagAt(drawing, far) && far.net !== undefined) {
					// Its other end on the same net, which no wire reaches: a label of the net.
					drawing.labels.push(makeLabel(net, far.at, far.direction));
				}
			}
			end = x;
			cursor = Math.max(cursor, placed.place[2] + GAP);
			for (const flag of drawing.flags) {
				cursor = Math.max(cursor, flag.box[2] + GAP);
			}
		}
		// What stands in the wire: one row each, and a row for the label where there is more than that.
		const rows: Drawing[] = branch.series.map(member => this.member(member));
		if (branch.label && rows.length > 0) {
			rows.push(this.labelRow(net));
		}
		if (rows.length === 0) {
			if (branch.label) {
				const x = Math.ceil(cursor);
				drawing.wire(net, [0, 0], [x, 0]);
				drawing.labels.push(makeLabel(net, [x, 0], 'right'));
			} else {
				drawing.wire(net, [0, 0], [end, 0]);
			}
			return drawing;
		}
		// Each row's drawing begins at its entry, at the origin.
		const boxes = rows.map(row => row.box() ?? [0, 0, 0, 0] as Box);
		if (rows.length === 1) {
			const x = Math.ceil(cursor - Math.min(0, boxes[0][0]));
			drawing.wire(net, [0, 0], [x, 0]);
			drawing.add(rows[0].moved(x, 0));
			return drawing;
		}
		// Several rows hang from a wire down from the end of the branch, the first on the branch's own row.
		const bus = Math.ceil(cursor);
		let y = 0;
		let previous: Box | undefined;
		const ys: number[] = [];
		rows.forEach((_row, index) => {
			const box = boxes[index];
			if (previous) {
				y = Math.ceil(y + previous[3] + GAP - box[1]);
			}
			ys.push(y);
			previous = box;
		});
		drawing.wire(net, [0, 0], [bus, 0]);
		drawing.wire(net, [bus, 0], [bus, ys[ys.length - 1]]);
		rows.forEach((row, index) => {
			const x = Math.ceil(bus + 1 - Math.min(0, boxes[index][0]));
			drawing.wire(net, [bus, ys[index]], [x, ys[index]]);
			drawing.add(row.moved(x, ys[index]));
		});
		return drawing;
	}

	/** A short wire and a label, as a row of its own. */
	private labelRow(net: string): Drawing {
		const drawing = new Drawing();
		drawing.wire(net, [0, 0], [1, 0]);
		drawing.labels.push(makeLabel(net, [1, 0], 'right'));
		return drawing;
	}

	/** What stands in a wire, drawn from its entry at the origin to the right. */
	private member(member: Series): Drawing {
		const drawing = new Drawing();
		switch (member.kind) {
			case 'two': {
				// Lying, the end it is reached by on the left.
				const ends = baseHalfBoardSchematicEnds(member.part);
				const symbol = moveSymbol(baseHalfBoardSchematicTwoEnded(member.part, { upright: false, flipped: ends[0] !== member.enter }), 2, 0);
				drawing.symbols.push(symbol);
				// What hangs beyond it begins clear of its texts, which may reach past its end.
				const next = this.branch(member.next, symbol.place[2] - 4 + GAP);
				drawing.add(next.moved(4, 0));
				return drawing;
			}
			case 'transistor': {
				const symbol = moveSymbol(baseHalfBoardSchematicTransistor(member.part), 2, 0);
				drawing.symbols.push(symbol);
				const [, top, bottom] = symbol.pins;
				drawing.add(this.column(member.top, top, 'up'));
				drawing.add(this.column(member.bottom, bottom, 'down'));
				return drawing;
			}
			case 'three': {
				const symbol = member.part.is === 'crystal' ? baseHalfBoardSchematicResonator(member.part, this.ground) : baseHalfBoardSchematicThreeEnded(member.part);
				const placed = moveSymbol(symbol, 2, 0);
				drawing.symbols.push(placed);
				for (const pin of placed.pins.slice(1)) {
					if (!this.flagAt(drawing, pin) && pin.net !== undefined) {
						drawing.labels.push(makeLabel(pin.net, pin.at, pin.direction));
					}
				}
				return drawing;
			}
		}
	}

	/**
	 * What goes on from a pin up or down: its flag, a label, or the parts of
	 * its net standing side by side, each reached from a bar across the end
	 * of the pin, and beyond each what its far end goes on with.
	 */
	column(column: IColumn, pin: IBaseHalfBoardSchematicPin, direction: 'up' | 'down'): Drawing {
		const drawing = new Drawing();
		if (this.flagAt(drawing, pin) || pin.net === undefined) {
			return drawing;
		}
		const sign = direction === 'up' ? -1 : 1;
		const net = pin.net;
		const pieces: Drawing[] = column.members.map(member => {
			const piece = new Drawing();
			// Standing, reached at its end nearest the pin.
			const symbol = this.standing(member.part, member.enter, direction === 'down');
			const enter = symbol.pins.find(each => each.pin === member.enter.pin)!;
			const placed = moveSymbol(symbol, -enter.at[0], -enter.at[1]);
			piece.symbols.push(placed);
			const far = placed.pins.find(each => each.pin !== member.enter.pin)!;
			if (member.next) {
				piece.add(this.column(member.next, far, direction));
			} else if (!this.flagAt(piece, far) && far.net !== undefined) {
				piece.labels.push(makeLabel(far.net, far.at, direction));
			}
			return piece;
		});
		if (column.label) {
			const piece = new Drawing();
			piece.wire(net, [0, 0], [0, sign]);
			piece.labels.push(makeLabel(net, [0, sign], direction));
			pieces.push(piece);
		}
		if (pieces.length === 0) {
			return drawing;
		}
		if (pieces.length === 1) {
			return drawing.add(pieces[0].moved(pin.at[0], pin.at[1]));
		}
		// Side by side to the right, each from its own place on a bar one step beyond the pin.
		const bar = pin.at[1] + sign;
		let x = pin.at[0];
		let previous: Box | undefined;
		const xs: number[] = [];
		for (const piece of pieces) {
			const box = piece.box()!;
			if (previous) {
				x = Math.ceil(x + previous[2] + GAP - box[0]);
			}
			xs.push(x);
			previous = box;
		}
		drawing.wire(net, pin.at, [pin.at[0], bar]);
		drawing.wire(net, [pin.at[0], bar], [xs[xs.length - 1], bar]);
		pieces.forEach((piece, index) => drawing.add(piece.moved(xs[index], bar)));
		return drawing;
	}
}

//#endregion

//#region Heads

/** The order heads are taken in: microcontrollers, logic, the other boxes, then connectors. */
function rankOf(kind: BaseHalfBoardSchematicKind): number {
	switch (kind) {
		case 'microcontroller': return 0;
		case 'logic': return 1;
		case 'connector': return 3;
		case 'stepper motor': return 4;
		default: return 2;
	}
}

/** Where a pin of a box stands by what it is (docs/specs/schematic.md, "A chip's pins"). */
type Group = 'power' | 'ground' | 'reset' | 'crystal' | 'special' | 'port' | 'in' | 'out' | 'other';

const INPUT = /^(IN\d*|IN[A-Z]|[AB]IN\d|EN\w*|~?CS\w*|CLK\w*|SCK|SCL|STEP|DIR|MS\d|~?RST\w*|~?RESET|SLP|~?SLEEP|RX\w*|SDI|MOSI|SIG|ILIM|ISET|PWM\w*|NC)$/i;
const OUTPUT = /^(OUT\w*|[AB]OUT\d|TX\w*|SDO|MISO|Q\d*|\d[AB]|[AB]\d|VOUT|FAULT|INT\w*)$/i;

function groupOf(part: IBaseHalfBoardSchematicPart, pin: IBaseHalfBoardSchematicPartPin): Group {
	const name = pin.name.toUpperCase();
	if (part.is === 'regulator') {
		return name === 'VOUT' ? 'out' : isBaseHalfBoardSchematicGroundName(name) ? 'ground' : name === 'VIN' ? 'in' : INPUT.test(name) ? 'in' : 'other';
	}
	if (isBaseHalfBoardSchematicGroundName(name)) {
		return 'ground';
	}
	if (isBaseHalfBoardSchematicPowerName(name)) {
		return 'power';
	}
	// A sensor's pins beside its supply and its ground are its outputs (D195).
	if (part.is === 'sensor') {
		return 'out';
	}
	if (part.is === 'microcontroller') {
		if (/^~?RESET$|^RST$/.test(name)) {
			return 'reset';
		}
		if (/^XTAL\d$/.test(name)) {
			return 'crystal';
		}
		if (/^P[A-Z]\d+$/.test(name)) {
			return 'port';
		}
		return 'special';
	}
	if (INPUT.test(name)) {
		return 'in';
	}
	if (OUTPUT.test(name)) {
		return 'out';
	}
	return 'other';
}

/** The order of a microcontroller's ports: by letter, then by bit. */
function portKey(name: string): [string, number] {
	const match = /^P([A-Z])(\d+)$/.exec(name.toUpperCase());
	return match ? [match[1], Number(match[2])] : ['', 0];
}

/** The numbers of a pin's pads as a box draws them: one pin for each pad of a power or a ground pin, and one for all of another. */
function drawnPins(part: IBaseHalfBoardSchematicPart, pin: IBaseHalfBoardSchematicPartPin, group: Group): (readonly string[])[] {
	return (group === 'power' || group === 'ground') && part.is !== 'connector' ? pin.numbers.map(number => [number]) : [pin.numbers];
}

interface ISidePin {
	readonly pin: IBaseHalfBoardSchematicPartPin;
	readonly numbers: readonly string[];
	/** A row of its own is kept empty before it: between two groups of pins. */
	readonly gapBefore: boolean;
	/** What it carries out of the box, drawn from its end at the origin to the right; nothing for a flag or a bare end. */
	drawing: Drawing | undefined;
}

/** What stands above a head: a part on power and ground alone, or a group of such parts, drawn, with the nets it is on and where it stands on the board. */
interface IAbove {
	readonly drawing: Drawing;
	readonly nets: ReadonlySet<string>;
	readonly board: readonly Vec2[];
}

class HeadLayout {

	private readonly classOf: IContext['classOf'];

	constructor(
		private readonly painter: Painter,
		private readonly context: IContext,
		private readonly branches: ReadonlyMap<string, IBranch>
	) {
		this.classOf = context.classOf;
	}

	/**
	 * A head with what it carries: its box and pins, the branch of each
	 * signal pin, the flags of its power and its ground, and the parts that
	 * stand above it. `facing` is the side a connector's pins are on.
	 */
	draw(part: IBaseHalfBoardSchematicPart, facing: 'left' | 'right', above: readonly IAbove[]): { readonly drawing: Drawing; readonly symbol: IBaseHalfBoardSchematicSymbol } {
		const sides = this.sides(part, facing);
		const stem = baseHalfBoardSchematicStem([...sides.left, ...sides.right, ...sides.top, ...sides.bottom].map(each => ({ numbers: each.numbers })));
		const normal = BASEHALF_SCHEMATIC_TEXT.normal;
		// The title inside a box: its name and its value, under the names of its pins on top.
		const titleLines = part.is === 'connector' ? [] : [part.name, ...baseHalfBoardSchematicValueLines(part.part.value)];
		const titleTop = sides.top.length > 0 ? 0.3 + normal.height + 0.4 : 0.35;
		const titleBottom = titleLines.length > 0 ? titleTop + normal.height + (titleLines.length - 1) * BASEHALF_SCHEMATIC_LINE + 0.6 : 0;
		// The rows of the sides: a step apart, and more where what two pins carry would meet.
		const rows = (pins: readonly ISidePin[], first: number) => {
			const offsets: number[] = [];
			let y = first;
			let below = 0;
			pins.forEach((each, index) => {
				const box = each.drawing?.box();
				const up = box ? Math.max(0.5, -box[1]) : 0.5;
				if (index > 0) {
					y = Math.max(y + 1, Math.ceil(y + below + GAP + up - 0.5)) + (each.gapBefore ? 1 : 0);
				}
				offsets.push(y);
				below = box ? Math.max(0.5, box[3]) : 0.5;
			});
			return { offsets, end: offsets.length > 0 ? y + below : first };
		};
		const firstRow = Math.max(1, Math.ceil(titleBottom + 0.5));
		const left = rows(sides.left, firstRow), right = rows(sides.right, firstRow);
		// Room under the last rows for the names of the pins at the bottom.
		const bottomBand = sides.bottom.length > 0 ? 0.6 + normal.height + 0.3 : 0.5;
		// A sensor keeps room under its title for the mark of what it senses (D195), and a display for its panel (D207).
		const panelRows = baseHalfBoardSchematicDisplayRows(part);
		const panelHeight = panelRows !== undefined ? DISPLAY_PANEL * panelRows / BASEHALF_SCHEMATIC_DISPLAY_COLUMNS : 0;
		const height = Math.max(2, Math.ceil(Math.max(left.end, right.end) + bottomBand), firstRow + 1, part.is === 'sensor' ? Math.ceil(titleBottom + SENSOR_MARK + bottomBand) : 0,
			panelRows !== undefined ? Math.ceil(titleBottom + panelHeight + 0.4 + bottomBand) : 0);
		// The width: the names of both sides with room between, the title, and the pins on top and at the bottom.
		const nameWidth = (pins: readonly ISidePin[]) => Math.max(0, ...pins.map(each => baseHalfBoardSchematicTextWidth(each.pin.name, 'normal')));
		const titleWidth = Math.max(0, ...titleLines.map(value => baseHalfBoardSchematicTextWidth(value, 'normal')));
		const across = (pins: readonly ISidePin[]) => pins.map(each => Math.max(baseHalfBoardSchematicTextWidth(each.pin.name, 'normal'), baseHalfBoardSchematicTextWidth(each.numbers.join(','), 'small') + 0.4, 1.2) + 0.8);
		const topWidths = across(sides.top), bottomWidths = across(sides.bottom);
		const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
		// A connector is as narrow as its names; a stepper motor has its motor beside them, and a sensor its mark.
		const sidesWidth = part.is === 'connector' ? nameWidth(sides.left) + nameWidth(sides.right) + 1.2
			: part.is === 'stepper motor' ? nameWidth(sides.left) + nameWidth(sides.right) + 4.4
				: part.is === 'sensor' ? nameWidth(sides.left) + nameWidth(sides.right) + 2.6 + SENSOR_MARK
					: panelRows !== undefined ? nameWidth(sides.left) + nameWidth(sides.right) + 2.4 + DISPLAY_PANEL
						: nameWidth(sides.left) + nameWidth(sides.right) + 2;
		const width = Math.max(2, Math.ceil(Math.max(sidesWidth, titleWidth + 1.2, sum(topWidths) + 0.6, sum(bottomWidths) + 0.6)));
		// The pins on top and at the bottom, spread evenly over the width.
		const spread = (widths: readonly number[]) => {
			const offsets: number[] = [];
			let x = (width - sum(widths)) / 2;
			for (const each of widths) {
				offsets.push(Math.round(x + each / 2));
				x += each;
			}
			// Each on a whole step, a step apart at least.
			for (let index = 1; index < offsets.length; index++) {
				offsets[index] = Math.max(offsets[index], offsets[index - 1] + 1);
			}
			return offsets;
		};
		const topOffsets = spread(topWidths), bottomOffsets = spread(bottomWidths);
		const boxPins: IBaseHalfBoardSchematicBoxPin[] = [
			...sides.left.map((each, index) => ({ pin: each.pin, numbers: each.numbers, side: 'left' as const, offset: left.offsets[index] })),
			...sides.right.map((each, index) => ({ pin: each.pin, numbers: each.numbers, side: 'right' as const, offset: right.offsets[index] })),
			...sides.top.map((each, index) => ({ pin: each.pin, numbers: each.numbers, side: 'up' as const, offset: topOffsets[index] })),
			...sides.bottom.map((each, index) => ({ pin: each.pin, numbers: each.numbers, side: 'down' as const, offset: bottomOffsets[index] }))
		];
		// A stepper motor turns by the steps of the driver its coils are joined to.
		const driver = part.is === 'stepper motor' ? part.pins.flatMap(pin => pin.net !== undefined ? this.context.pinsOfNet.get(pin.net) ?? [] : []).find(ref => ref.part.is === 'step driver')?.part.name : undefined;
		const symbol = baseHalfBoardSchematicBox(part, width, Math.max(height, part.is === 'stepper motor' ? 4 : 0), boxPins, stem, { top: titleTop, rows: titleLines.length }, driver);
		const drawing = new Drawing();
		drawing.symbols.push(symbol);
		const all = [...sides.left, ...sides.right, ...sides.top, ...sides.bottom];
		symbol.pins.forEach((pin, index) => {
			const side = all[index];
			if (pin.open || pin.net === undefined) {
				return;
			}
			if (this.painter.flagAt(drawing, pin)) {
				return;
			}
			const carried = side.drawing;
			if (!carried) {
				return;
			}
			drawing.add(pin.direction === 'left' ? carried.mirrored().moved(pin.at[0], pin.at[1]) : carried.moved(pin.at[0], pin.at[1]));
		});
		if (above.length > 0) {
			drawing.add(this.above(above, symbol, drawing));
		}
		return { drawing, symbol };
	}

	/** The pins of a head by side, each with what it carries. */
	private sides(part: IBaseHalfBoardSchematicPart, facing: 'left' | 'right'): { left: ISidePin[]; right: ISidePin[]; top: ISidePin[]; bottom: ISidePin[] } {
		const carried = (pin: IBaseHalfBoardSchematicPartPin): Drawing | undefined => {
			if (pin.open || pin.net === undefined || this.classOf(pin.net) !== 'signal') {
				return undefined;
			}
			const branch = this.branches.get(pin.pin);
			return branch ? this.painter.branch(branch) : undefined;
		};
		const side = (pin: IBaseHalfBoardSchematicPartPin, numbers: readonly string[], gapBefore: boolean): ISidePin => ({ pin, numbers, gapBefore, drawing: carried(pin) });
		if (part.is === 'connector' || part.is === 'stepper motor') {
			// A connector's pins stand on one side, in the order of their pads.
			const ordered = [...part.pins].sort((one, other) => compareNumbers(one.numbers[0], other.numbers[0]));
			const pins = ordered.map(pin => side(pin, pin.numbers, false));
			return facing === 'left' ? { left: pins, right: [], top: [], bottom: [] } : { left: [], right: pins, top: [], bottom: [] };
		}
		const groups = part.pins.map(pin => ({ pin, group: groupOf(part, pin) }));
		const top: ISidePin[] = [], bottom: ISidePin[] = [];
		for (const { pin, group } of groups) {
			for (const numbers of drawnPins(part, pin, group)) {
				if (group === 'power') {
					top.push({ pin, numbers, gapBefore: false, drawing: undefined });
				} else if (group === 'ground') {
					bottom.push({ pin, numbers, gapBefore: false, drawing: undefined });
				}
			}
		}
		if (part.is === 'microcontroller') {
			// Its reset, its crystal, and its other pins of no port on the left, then its ports in order, each whole on one side.
			const specials = (['reset', 'crystal', 'special'] as const).map(group => groups.filter(each => each.group === group).map(each => each.pin)).filter(list => list.length > 0);
			const ports = new Map<string, IBaseHalfBoardSchematicPartPin[]>();
			for (const { pin } of groups.filter(each => each.group === 'port').sort((one, other) => {
				const [a, b] = [portKey(one.pin.name), portKey(other.pin.name)];
				return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1];
			})) {
				const letter = portKey(pin.name)[0];
				ports.set(letter, [...ports.get(letter) ?? [], pin]);
			}
			const left: ISidePin[] = [];
			specials.forEach((list, index) => list.forEach((pin, at) => left.push(side(pin, pin.numbers, index > 0 && at === 0))));
			const portList = [...ports.values()].map(list => list.map((pin, at) => side(pin, pin.numbers, at === 0)));
			// The heights each side would take: the ports are parted where the two sides come nearest to one height.
			const heightOf = (pins: readonly ISidePin[]) => pins.reduce((total, each) => {
				const box = each.drawing?.box();
				return total + Math.max(1, box ? Math.max(0.5, -box[1]) + Math.max(0.5, box[3]) + GAP : 1) + (each.gapBefore ? 1 : 0);
			}, 0);
			let best = 0, bestHeight = Infinity;
			for (let split = 0; split <= portList.length; split++) {
				const rightPins = portList.slice(0, split).flat(), leftPins = [...left, ...portList.slice(split).flat()];
				const tallest = Math.max(heightOf(rightPins), heightOf(leftPins));
				if (tallest < bestHeight - 1e-9) {
					best = split;
					bestHeight = tallest;
				}
			}
			const right = portList.slice(0, best).flat().map((each, index) => index === 0 ? { ...each, gapBefore: false } : each);
			const leftAll = [...left, ...portList.slice(best).flat()];
			if (leftAll.length > 0 && left.length > 0 && leftAll.length > left.length) {
				leftAll[left.length] = { ...leftAll[left.length], gapBefore: true };
			}
			if (leftAll.length > 0) {
				leftAll[0] = { ...leftAll[0], gapBefore: false };
			}
			return { left: leftAll, right, top, bottom };
		}
		// Other boxes: inputs on the left and outputs on the right, each in the order of its pads; the rest fill the shorter side.
		const inputs = groups.filter(each => each.group === 'in').map(each => side(each.pin, each.pin.numbers, false));
		const outputs = groups.filter(each => each.group === 'out').map(each => side(each.pin, each.pin.numbers, false));
		// The rest in the order of their pads: as many on the left as bring the two sides nearest one height, the others on the right.
		const others = groups.filter(each => each.group === 'other' || each.group === 'reset' || each.group === 'crystal' || each.group === 'special' || each.group === 'port').map(each => each.pin);
		const toLeft = Math.max(0, Math.min(others.length, Math.ceil((inputs.length + outputs.length + others.length) / 2) - inputs.length));
		others.forEach((pin, index) => (index < toLeft ? inputs : outputs).push(side(pin, pin.numbers, false)));
		return { left: inputs, right: this.inTheirOrder(part, outputs), top, bottom };
	}

	/**
	 * Outputs that all go to one other head, each by a net of two pins, stand
	 * in the order of that head's pins, so that each is one straight wire to
	 * it: a driver's coils in the order of its motor's connector.
	 */
	private inTheirOrder(part: IBaseHalfBoardSchematicPart, pins: ISidePin[]): ISidePin[] {
		const targets = pins.map(each => {
			const others = each.pin.net !== undefined && this.classOf(each.pin.net) === 'signal' ? (this.context.pinsOfNet.get(each.pin.net) ?? []).filter(ref => ref.part !== part) : [];
			return others.length === 1 && this.context.isHead(others[0].part) ? others[0] : undefined;
		});
		const target = targets[0]?.part;
		if (pins.length < 2 || !target || targets.some(each => each?.part !== target)) {
			return pins;
		}
		const order = new Map(target.pins.map((pin, index) => [pin, index]));
		return pins.map((each, index) => ({ each, at: order.get(targets[index]!.pin) ?? 0 })).sort((one, other) => one.at - other.at).map(({ each }) => each);
	}

	/**
	 * What stands above a head, each piece by the pin of its nets nearest it
	 * on the board, in a row clear of what the head carries.
	 */
	private above(above: readonly IAbove[], head: IBaseHalfBoardSchematicSymbol, drawn: Drawing): Drawing {
		const row = new Drawing();
		const pieces = above.map(({ drawing: piece, nets, board }) => {
			// Where it would stand: over the pin of the head on one of its nets that is nearest it on the board.
			let wanted = (head.body[0] + head.body[2]) / 2;
			let nearest = Infinity;
			for (const pin of head.pins) {
				const own = this.context.boardOf.get(pin.pin);
				if (pin.net === undefined || !nets.has(pin.net) || !own) {
					continue;
				}
				for (const place of board) {
					const distance = Math.hypot(own[0] - place[0], own[1] - place[1]);
					if (distance < nearest - 1e-9) {
						nearest = distance;
						wanted = pin.at[0];
					}
				}
			}
			return { piece, box: piece.box()!, wanted };
		});
		// Left to right by where each would stand, each clear of the one before.
		pieces.sort((one, other) => one.wanted - other.wanted);
		const top = drawn.box()![1];
		let next = -Infinity;
		const placed: { piece: Drawing; x: number; box: Box }[] = [];
		for (const { piece, box, wanted } of pieces) {
			const x = Math.ceil(Math.max(wanted, next - box[0]));
			placed.push({ piece, x, box });
			next = x + box[2] + GAP;
		}
		// The row is moved left so that it is centred where it wanted to stand, and stands clear above what the head carries.
		if (placed.length > 0) {
			const first = placed[0], last = placed[placed.length - 1];
			const span = [first.x + first.box[0], last.x + last.box[2]];
			const wantedMiddle = pieces.reduce((total, each) => total + each.wanted, 0) / pieces.length;
			const shift = Math.round(Math.min(0, wantedMiddle - (span[0] + span[1]) / 2));
			const bottom = Math.max(...placed.map(each => each.box[3]));
			const y = Math.floor(top - GAP - bottom);
			for (const each of placed) {
				row.add(each.piece.moved(each.x + shift, y));
			}
		}
		return row;
	}
}

/** Two numbers of pads in their order: as numbers where both are, and as text otherwise. */
function compareNumbers(one: string, other: string): number {
	const a = Number(one), b = Number(other);
	if (Number.isFinite(a) && Number.isFinite(b)) {
		return a - b;
	}
	return one < other ? -1 : one > other ? 1 : 0;
}

//#endregion

//#region The sheet

interface IBlock {
	readonly head: IBaseHalfBoardSchematicPart;
	readonly drawing: Drawing;
	readonly symbol: IBaseHalfBoardSchematicSymbol;
	readonly children: IBlock[];
	/** The side of its parent it stands on, and its parent's pins of the nets they share. */
	readonly side: 'left' | 'right';
	readonly shared: readonly IBaseHalfBoardSchematicPartPin[];
}

/**
 * Lays out the schematic of a board: the same board gives the same sheet.
 */
export function layOutBaseHalfBoardSchematic(board: IBaseHalfBoard): IBaseHalfBoardSchematic {
	const { parts, nets: classes } = baseHalfBoardSchematicParts(board);
	const classOf = (net: string | undefined) => net === undefined ? undefined : classes.get(net);
	const ground = new Set([...classes].filter(([, kind]) => kind === 'ground').map(([net]) => net));
	const power = new Set([...classes].filter(([, kind]) => kind === 'power').map(([net]) => net));
	const boardOf = new Map<string, Vec2>();
	const pinsOfNet = new Map<string, IPinRef[]>();
	for (const part of parts) {
		for (const pin of part.pins) {
			boardOf.set(pin.pin, pin.board);
			if (pin.net !== undefined) {
				pinsOfNet.set(pin.net, [...pinsOfNet.get(pin.net) ?? [], { part, pin }]);
			}
		}
	}
	// Each net's pins in the order the file's net writes them.
	for (const net of board.nets) {
		const order = net.pins.map(pin => `${pin.part}.${pin.pin}`);
		const listed = pinsOfNet.get(net.name);
		if (listed) {
			const at = (ref: IPinRef) => {
				const index = order.findIndex(text => ref.pin.numbers.some(number => text === `${ref.part.name}.${number}`));
				return index < 0 ? order.length : index;
			};
			listed.sort((one, other) => at(one) - at(other));
		}
	}
	const context: IContext = { classOf, ground, groundNamed: ground.size > 1, boardOf, pinsOfNet, isHead: isBaseHalfBoardSchematicHead };
	const signalCount = (part: IBaseHalfBoardSchematicPart) => new Set(part.pins.filter(pin => classOf(pin.net) === 'signal').map(pin => pin.net)).size;
	const heads = parts.filter(isBaseHalfBoardSchematicHead).map((part, index) => ({ part, index })).sort((one, other) =>
		rankOf(one.part.is) - rankOf(other.part.is) || signalCount(other.part) - signalCount(one.part) || one.index - other.index).map(each => each.part);

	// The branches of each head's signal pins, the first heads first: what each pin carries is claimed by the first to reach it.
	const planner = new Planner(pinsOfNet, classOf, isBaseHalfBoardSchematicHead);
	const branches = new Map<string, IBranch>();
	for (const head of heads) {
		for (const pin of orderedPins(head)) {
			if (pin.net !== undefined && !pin.open && classOf(pin.net) === 'signal') {
				branches.set(pin.pin, planner.branch(pin.net, { part: head, pin }, head.name, 0));
			}
		}
	}

	// The parts that no branch reached, in groups joined by signal nets: each group stands above the head nearest it on the
	// board among those with a pin on one of its nets, or is a block of its own.
	const painter = new Painter(context);
	const above = new Map<string, IAbove[]>();
	const own: { readonly drawing: Drawing; readonly at: Vec2 }[] = [];
	for (const group of looseGroups(parts.filter(part => !isBaseHalfBoardSchematicHead(part) && !planner.claimed.has(part.name)), classOf)) {
		const drawing = drawGroup(group, planner, painter, classOf);
		const nets = new Set(group.flatMap(part => part.pins.map(pin => pin.net).filter((net): net is string => net !== undefined)));
		const places = group.flatMap(part => part.pins.map(pin => pin.board));
		const head = nearestHead(heads, nets, places);
		if (head) {
			above.set(head.name, [...above.get(head.name) ?? [], { drawing, nets, board: places }]);
		} else {
			own.push({ drawing, at: group[0].part.at });
		}
	}

	// Each head hangs on the head before it with which it shares the most signal nets, through its pins or the parts its
	// branches carry; the parent's pins of those nets say which side of it the head stands on.
	const reachOf = new Map(heads.map(head => [head.name, netsReached(head, parts, planner, branches, classOf)]));
	const shared = new Map<string, { readonly parent: string; readonly pins: readonly IBaseHalfBoardSchematicPartPin[] }>();
	heads.forEach((head, index) => {
		const own_ = reachOf.get(head.name)!;
		let best: { parent: IBaseHalfBoardSchematicPart; pins: IBaseHalfBoardSchematicPartPin[] } | undefined;
		for (const earlier of heads.slice(0, index)) {
			const theirs = reachOf.get(earlier.name)!;
			const pins = [...own_.keys()].filter(net => head.pins.some(pin => pin.net === net)).map(net => theirs.get(net)).filter((pin): pin is IBaseHalfBoardSchematicPartPin => pin !== undefined);
			if (pins.length > (best?.pins.length ?? 0)) {
				best = { parent: earlier, pins };
			}
		}
		if (best) {
			shared.set(head.name, { parent: best.parent.name, pins: best.pins });
		}
	});

	// The heads drawn in order, parents before their children, so that each child knows the side of its parent it stands on.
	const headLayout = new HeadLayout(painter, context, branches);
	const sideOfPin = new Map<string, BaseHalfBoardSchematicDirection>();
	const blocks = new Map<string, IBlock>();
	for (const head of heads) {
		const link = shared.get(head.name);
		let side: 'left' | 'right' = 'right';
		if (link) {
			const lefts = link.pins.filter(pin => sideOfPin.get(pin.pin) === 'left').length;
			side = lefts * 2 > link.pins.length ? 'left' : 'right';
		}
		// A connector stands with its pins toward the head it hangs on.
		const drawn = headLayout.draw(head, side === 'right' ? 'left' : 'right', above.get(head.name) ?? []);
		for (const pin of drawn.symbol.pins) {
			sideOfPin.set(pin.pin, pin.direction);
		}
		blocks.set(head.name, { head, drawing: drawn.drawing, symbol: drawn.symbol, children: [], side, shared: link?.pins ?? [] });
	}
	for (const head of heads) {
		const link = shared.get(head.name);
		if (link) {
			const child = blocks.get(head.name)!;
			blocks.get(link.parent)!.children.push(child);
		}
	}
	const roots = heads.filter(head => !shared.has(head.name)).map(head => ({ head, drawing: compose(blocks.get(head.name)!) }));

	// The first tree in the middle; the other blocks in rows above it, from the left by where their parts stand on the board.
	const sheet = new Drawing();
	const main = roots[0]?.drawing ?? new Drawing();
	sheet.add(main);
	const others = [
		...roots.slice(1).map(root => ({ drawing: root.drawing, at: root.head.part.at })),
		...own
	].sort((one, other) => one.at[0] - other.at[0] || other.at[1] - one.at[1]);
	const mainBox = main.box() ?? [0, 0, 40, 0];
	const rowWidth = Math.max(60, mainBox[2] - mainBox[0]);
	let rowBottom = mainBox[1] - 3 * GAP;
	let index = 0;
	while (index < others.length) {
		// One row: as many as fit in its width.
		const row: { drawing: Drawing; box: Box }[] = [];
		let width = 0;
		while (index < others.length) {
			const box = others[index].drawing.box() ?? [0, 0, 0, 0];
			const wide = box[2] - box[0];
			if (row.length > 0 && width + 2 * GAP + wide > rowWidth) {
				break;
			}
			row.push({ drawing: others[index].drawing, box });
			width += (row.length > 1 ? 2 * GAP : 0) + wide;
			index++;
		}
		const tall = Math.max(...row.map(each => each.box[3] - each.box[1]));
		let x = mainBox[0];
		for (const each of row) {
			sheet.add(each.drawing.moved(Math.round(x - each.box[0]), Math.floor(rowBottom - each.box[3])));
			x += each.box[2] - each.box[0] + 2 * GAP;
		}
		rowBottom = rowBottom - tall - 3 * GAP;
	}

	// Two labels of one net that face each other on one row, with nothing between them, are one wire.
	joinFacingLabels(sheet);

	// The sheet from its upper left corner, with its margin.
	const box = sheet.box() ?? [0, 0, 0, 0];
	const moved = sheet.moved(Math.round(MARGIN - box[0]), Math.round(MARGIN - box[1]));
	const size: Vec2 = [Math.ceil(box[2] - box[0] + 2 * MARGIN), Math.ceil(box[3] - box[1] + 2 * MARGIN)];
	const order = new Map(board.parts.map((part, at) => [part.name, at]));
	const symbols = [...moved.symbols].sort((one, other) => (order.get(one.part) ?? 0) - (order.get(other.part) ?? 0));
	const tags = placeTags(moved, symbols, [...classes].filter(([, kind]) => kind === 'signal').map(([net]) => net));
	return {
		size, symbols, wires: moved.wires, junctions: junctionsOf(moved.wires, symbols), labels: moved.labels, flags: moved.flags, tags,
		power: [...power], ground: [...ground]
	};
}

/**
 * A head's block with the blocks that hang on it, on each side in a column
 * beyond what it carries there, one under another in the order of the
 * parent's pins they share nets with; a child stands so that its pin of the
 * first such net is on the row of the parent's pin of it, where the column
 * has room.
 */
function compose(node: IBlock): Drawing {
	const drawing = new Drawing().add(node.drawing);
	for (const side of ['right', 'left'] as const) {
		const children = node.children.filter(child => child.side === side).map(child => {
			// The parent's pins of the shared nets on this side, the first by its row; or the first of them all.
			const rowed = child.shared.map(pin => ({ pin, at: node.symbol.pins.find(each => each.pin === pin.pin) })).filter(each => each.at !== undefined);
			const onSide = rowed.filter(each => each.at!.direction === side);
			const first = (onSide.length > 0 ? onSide : rowed).sort((one, other) => one.at!.at[1] - other.at!.at[1])[0];
			return { child, first };
		}).sort((one, other) => (one.first?.at?.at[1] ?? Infinity) - (other.first?.at?.at[1] ?? Infinity));
		if (children.length === 0) {
			continue;
		}
		const ownBox = drawing.box()!;
		const column = side === 'right' ? Math.ceil(ownBox[2] + 2 * GAP) : Math.floor(ownBox[0] - 2 * GAP);
		let next = -Infinity;
		for (const { child, first } of children) {
			const composed = compose(child);
			const box = composed.box()!;
			const anchor = first ? child.symbol.pins.find(pin => pin.net !== undefined && pin.net === first.pin.net) : undefined;
			const wanted = first?.at && anchor ? first.at.at[1] - anchor.at[1] : -box[1];
			const y = Math.ceil(Math.max(wanted, next - box[1]));
			const x = side === 'right' ? column - box[0] : column - box[2];
			drawing.add(composed.moved(Math.round(x), y));
			next = y + box[3] + 2 * GAP;
		}
	}
	return drawing;
}

/** The signal nets a head reaches, through its pins and the parts its branches carry, each with the pin of the head whose branch reaches it. */
function netsReached(head: IBaseHalfBoardSchematicPart, parts: readonly IBaseHalfBoardSchematicPart[], planner: Planner, branches: ReadonlyMap<string, IBranch>, classOf: IContext['classOf']): Map<string, IBaseHalfBoardSchematicPartPin> {
	const nets = new Map<string, IBaseHalfBoardSchematicPartPin>();
	for (const pin of head.pins) {
		if (pin.net !== undefined && classOf(pin.net) === 'signal') {
			nets.set(pin.net, pin);
		}
	}
	for (const part of parts) {
		if (planner.claimedBy.get(part.name) !== head.name) {
			continue;
		}
		for (const pin of part.pins) {
			if (pin.net === undefined || classOf(pin.net) !== 'signal' || nets.has(pin.net)) {
				continue;
			}
			const root = orderedPins(head).find(own => {
				const branch = branches.get(own.pin);
				return branch !== undefined && branchHolds(branch, pin.net!);
			});
			if (root) {
				nets.set(pin.net, root);
			}
		}
	}
	return nets;
}

/** The head nearest a group on the board, among the heads with a pin on one of its nets. */
function nearestHead(heads: readonly IBaseHalfBoardSchematicPart[], nets: ReadonlySet<string>, places: readonly Vec2[]): IBaseHalfBoardSchematicPart | undefined {
	let best: IBaseHalfBoardSchematicPart | undefined, distance = Infinity;
	for (const head of heads) {
		if (!head.pins.some(pin => pin.net !== undefined && nets.has(pin.net))) {
			continue;
		}
		for (const pin of head.pins) {
			for (const place of places) {
				const reach = Math.hypot(place[0] - pin.board[0], place[1] - pin.board[1]);
				if (reach < distance - 1e-9) {
					distance = reach;
					best = head;
				}
			}
		}
	}
	return best;
}

/** The parts no branch reached, in groups that signal nets join, each group in the order of the file. */
function looseGroups(parts: readonly IBaseHalfBoardSchematicPart[], classOf: IContext['classOf']): IBaseHalfBoardSchematicPart[][] {
	const groups: IBaseHalfBoardSchematicPart[][] = [];
	const groupOfPart = new Map<string, IBaseHalfBoardSchematicPart[]>();
	for (const part of parts) {
		const signals = new Set(part.pins.filter(pin => classOf(pin.net) === 'signal').map(pin => pin.net));
		// The groups this part joins, merged into the first of them.
		const joined = groups.filter(group => group.some(other => other.pins.some(pin => pin.net !== undefined && signals.has(pin.net))));
		if (joined.length === 0) {
			const group = [part];
			groups.push(group);
			groupOfPart.set(part.name, group);
			continue;
		}
		const [first, ...rest] = joined;
		first.push(part);
		for (const other of rest) {
			first.push(...other);
			groups.splice(groups.indexOf(other), 1);
		}
	}
	const order = new Map(parts.map((part, index) => [part.name, index]));
	return groups.map(group => group.sort((one, other) => order.get(one.name)! - order.get(other.name)!)).sort((one, other) => order.get(one[0].name)! - order.get(other[0].name)!);
}

/**
 * A group of parts that no branch reached: a column down from the first
 * part with a pin on a power net, its power on top, through the parts its
 * signal nets join; or up from a part on a ground net; the parts the column
 * does not reach each standing beside it, with their labels.
 */
function drawGroup(group: readonly IBaseHalfBoardSchematicPart[], planner: Planner, painter: Painter, classOf: IContext['classOf']): Drawing {
	const drawing = new Drawing();
	const pieces: Drawing[] = [];
	const start = group.find(part => part.pins.length === 2 && part.pins.some(pin => classOf(pin.net) === 'power'))
		?? group.find(part => part.pins.length === 2 && part.pins.some(pin => classOf(pin.net) === 'ground'))
		?? group[0];
	const alone = (part: IBaseHalfBoardSchematicPart) => {
		const piece = new Drawing();
		const symbol = part.pins.length === 1 ? baseHalfBoardSchematicTestPoint(part, classOf(part.pins[0].net) === 'power' ? 'up' : 'down')
			: part.pins.length === 2 ? painter.standing(part, part.pins.find(pin => classOf(pin.net) === 'power') ?? part.pins.find(pin => classOf(pin.net) !== 'ground') ?? part.pins[0], true)
				: BASEHALF_SCHEMATIC_TRANSISTORS.has(part.is) && baseHalfBoardSchematicTransistorPins(part) ? baseHalfBoardSchematicTransistor(part) : baseHalfBoardSchematicThreeEnded(part);
		piece.symbols.push(symbol);
		for (const pin of symbol.pins) {
			if (!painter.flagAt(piece, pin) && pin.net !== undefined) {
				piece.labels.push(makeLabel(pin.net, pin.at, pin.direction));
			}
		}
		return piece;
	};
	planner.claim(start, start.name);
	if (start.pins.length === 2) {
		const piece = new Drawing();
		const powered = start.pins.find(pin => classOf(pin.net) === 'power');
		const grounded = start.pins.find(pin => classOf(pin.net) === 'ground');
		// From its power down, or from its ground up.
		const symbol = powered ? painter.standing(start, powered, true) : grounded ? painter.standing(start, grounded, false) : painter.standing(start, start.pins[0], true);
		piece.symbols.push(symbol);
		const [top, bottom] = symbol.pins;
		const onward = powered || !grounded ? bottom : top;
		const back = onward === bottom ? top : bottom;
		if (!painter.flagAt(piece, back) && back.net !== undefined) {
			piece.labels.push(makeLabel(back.net, back.at, back.direction));
		}
		if (!painter.flagAt(piece, onward) && onward.net !== undefined) {
			const column = planner.column(start.pins.find(pin => pin.pin === onward.pin)!, start, start.name, 1);
			piece.add(painter.column(column, onward, onward === bottom ? 'down' : 'up'));
		}
		pieces.push(piece);
	} else {
		pieces.push(alone(start));
	}
	for (const part of group) {
		if (!planner.claimed.has(part.name)) {
			planner.claim(part, part.name);
			pieces.push(alone(part));
		}
	}
	// Side by side, each clear of the one before.
	let x = 0;
	for (const piece of pieces) {
		const box = piece.box()!;
		const at = Math.ceil(x - box[0]);
		drawing.add(piece.moved(at, 0));
		x = at + box[2] + GAP;
	}
	return drawing;
}

/** The pins of a head the order its branches are claimed in: a microcontroller's reset, crystal, and ports in order; another's in the order of its pads. */
function orderedPins(part: IBaseHalfBoardSchematicPart): IBaseHalfBoardSchematicPartPin[] {
	if (part.is !== 'microcontroller') {
		return [...part.pins];
	}
	const rank = (pin: IBaseHalfBoardSchematicPartPin) => {
		const group = groupOf(part, pin);
		return group === 'reset' ? 0 : group === 'crystal' ? 1 : group === 'special' ? 2 : group === 'port' ? 3 : 4;
	};
	return [...part.pins].sort((one, other) => {
		const a = rank(one), b = rank(other);
		if (a !== b) {
			return a - b;
		}
		const [p, q] = [portKey(one.name), portKey(other.name)];
		return p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : p[1] - q[1] || compareNumbers(one.numbers[0], other.numbers[0]);
	});
}

function branchHolds(branch: IBranch, net: string): boolean {
	if (branch.net === net) {
		return true;
	}
	return branch.series.some(member => member.kind === 'two' ? branchHolds(member.next, net) : member.kind === 'transistor' ? columnHolds(member.top, net) || columnHolds(member.bottom, net) : member.part.pins.some(pin => pin.net === net))
		|| branch.hangers.some(hanger => hanger.part.pins.some(pin => pin.net === net));
}

function columnHolds(column: IColumn, net: string): boolean {
	return column.pin.net === net || column.members.some(member => member.part.pins.some(pin => pin.net === net) || (member.next !== undefined && columnHolds(member.next, net)));
}

/**
 * Two labels of one net that face each other on one row, with nothing
 * between them, become one wire, and the labels go; so do a label and a
 * pin of the net that face each other so.
 */
function joinFacingLabels(sheet: Drawing): void {
	const byNet = new Map<string, IBaseHalfBoardSchematicLabel[]>();
	for (const label of sheet.labels) {
		byNet.set(label.net, [...byNet.get(label.net) ?? [], label]);
	}
	for (const [net, labels] of byNet) {
		if (labels.length !== 2) {
			continue;
		}
		const [one, other] = labels;
		const rightward = one.direction === 'right' ? one : other.direction === 'right' ? other : undefined;
		const leftward = rightward === one ? other : one;
		if (!rightward || leftward.direction !== 'left' || rightward.at[1] !== leftward.at[1] || !(rightward.at[0] < leftward.at[0])) {
			continue;
		}
		const y = rightward.at[1];
		const segment: Box = [rightward.at[0], y - 0.05, leftward.at[0], y + 0.05];
		// Nothing between them: no symbol, no other label, flag, or wire.
		const blocked = sheet.symbols.some(symbol => baseHalfBoardSchematicBoxesMeet(symbol.place, segment))
			|| sheet.labels.some(label => label !== one && label !== other && baseHalfBoardSchematicBoxesMeet(label.box, segment))
			|| sheet.flags.some(flag => baseHalfBoardSchematicBoxesMeet(flag.box, segment))
			|| sheet.wires.some(wire => wire.net !== net && wire.points.some((point, index) => index > 0 && baseHalfBoardSchematicBoxesMeet(segmentBox(wire.points[index - 1], point), segment)));
		if (blocked) {
			continue;
		}
		sheet.labels.splice(sheet.labels.indexOf(one), 1);
		sheet.labels.splice(sheet.labels.indexOf(other), 1);
		sheet.wires.push({ net, points: [rightward.at, leftward.at] });
	}
}

function segmentBox(from: Vec2, to: Vec2): Box {
	return [Math.min(from[0], to[0]), Math.min(from[1], to[1]), Math.max(from[0], to[0]), Math.max(from[1], to[1])];
}

/** The dots of a schematic's wires: where three ends of wires and pins, or more, of one net meet, or a wire's end meets another's middle. */
function junctionsOf(wires: readonly IBaseHalfBoardSchematicWire[], symbols: readonly IBaseHalfBoardSchematicSymbol[]): { readonly net: string; readonly at: Vec2 }[] {
	const key = (point: Vec2) => `${Math.round(point[0] * 100)},${Math.round(point[1] * 100)}`;
	const junctions: { net: string; at: Vec2 }[] = [];
	const byNet = new Map<string, IBaseHalfBoardSchematicWire[]>();
	for (const wire of wires) {
		byNet.set(wire.net, [...byNet.get(wire.net) ?? [], wire]);
	}
	const pinEnds = new Map<string, number>();
	for (const symbol of symbols) {
		for (const pin of symbol.pins) {
			pinEnds.set(`${pin.net}|${key(pin.at)}`, (pinEnds.get(`${pin.net}|${key(pin.at)}`) ?? 0) + 1);
		}
	}
	for (const [net, list] of byNet) {
		const count = new Map<string, { at: Vec2; ends: number }>();
		const add = (point: Vec2, ends: number) => {
			const entry = count.get(key(point)) ?? { at: point, ends: 0 };
			entry.ends += ends;
			count.set(key(point), entry);
		};
		for (const wire of list) {
			wire.points.forEach((point, index) => add(point, index === 0 || index === wire.points.length - 1 ? 1 : 2));
		}
		for (const [place, entry] of count) {
			// A wire's end on another wire's middle.
			for (const wire of list) {
				for (let index = 1; index < wire.points.length; index++) {
					const [a, b] = [wire.points[index - 1], wire.points[index]];
					const inside = (a[0] === b[0] && Math.abs(entry.at[0] - a[0]) < 1e-6 && entry.at[1] > Math.min(a[1], b[1]) + 1e-6 && entry.at[1] < Math.max(a[1], b[1]) - 1e-6)
						|| (a[1] === b[1] && Math.abs(entry.at[1] - a[1]) < 1e-6 && entry.at[0] > Math.min(a[0], b[0]) + 1e-6 && entry.at[0] < Math.max(a[0], b[0]) - 1e-6);
					if (inside) {
						entry.ends += 2;
					}
				}
			}
			const ends = entry.ends + (pinEnds.get(`${net}|${place}`) ?? 0);
			if (ends >= 3) {
				junctions.push({ net, at: entry.at });
			}
		}
	}
	return junctions;
}

/**
 * The tag of each signal net, where a running board's voltage of it is
 * written: above the longest piece of its wires that has room, else beside
 * one of its labels, free of everything; a net that finds no room has none.
 */
function placeTags(sheet: Drawing, symbols: readonly IBaseHalfBoardSchematicSymbol[], nets: readonly string[]): IBaseHalfBoardSchematicTag[] {
	const normal = BASEHALF_SCHEMATIC_TEXT.normal;
	const width = baseHalfBoardSchematicTextWidth(TAG_TEXT, 'normal');
	const taken: Box[] = [
		...symbols.map(symbol => symbol.place),
		...sheet.labels.map(label => label.box),
		...sheet.flags.map(flag => flag.box)
	];
	const wireBoxes = sheet.wires.flatMap(wire => wire.points.slice(1).map((point, index) => ({ net: wire.net, box: segmentBox(wire.points[index], point) })));
	const tags: IBaseHalfBoardSchematicTag[] = [];
	const free = (box: Box) => !taken.some(other => baseHalfBoardSchematicBoxesMeet(box, other, 0.15)) && !wireBoxes.some(wire => baseHalfBoardSchematicBoxesMeet(box, wire.box, 0.1));
	for (const net of nets) {
		const pieces = wireBoxes.filter(wire => wire.net === net && wire.box[1] === wire.box[3]).sort((one, other) => (other.box[2] - other.box[0]) - (one.box[2] - one.box[0]));
		let found: IBaseHalfBoardSchematicTag | undefined;
		for (const piece of pieces) {
			const length = piece.box[2] - piece.box[0];
			if (length < width + 0.4) {
				continue;
			}
			// Above the piece, at its middle, and else under it.
			for (const below of [false, true]) {
				const at: Vec2 = [(piece.box[0] + piece.box[2]) / 2 - width / 2, below ? piece.box[1] + 0.25 + normal.height : piece.box[1] - 0.25];
				const box = baseHalfBoardSchematicTextBox(TAG_TEXT, at, 'normal', 'left');
				if (free(box)) {
					found = { net, at, box };
					break;
				}
			}
			if (found) {
				break;
			}
		}
		if (!found) {
			for (const label of sheet.labels.filter(each => each.net === net)) {
				// Beside the label, on the side away from its wire, and else over it.
				const candidates: Vec2[] = label.direction === 'right' ? [[label.box[2] + 0.4, label.at[1] + normal.height / 2]]
					: label.direction === 'left' ? [[label.box[0] - 0.4 - width, label.at[1] + normal.height / 2]]
						: [[label.box[2] + 0.4, (label.box[1] + label.box[3]) / 2 + normal.height / 2]];
				candidates.push([label.box[0], label.box[1] - 0.3]);
				for (const at of candidates) {
					const box = baseHalfBoardSchematicTextBox(TAG_TEXT, at, 'normal', 'left');
					if (free(box)) {
						found = { net, at, box };
						break;
					}
				}
				if (found) {
					break;
				}
			}
		}
		if (found) {
			tags.push(found);
			taken.push(found.box);
		}
	}
	return tags;
}

//#endregion

/** Every text of a symbol, with the box it takes: what the layout keeps clear of wires and of each other. */
export function baseHalfBoardSchematicTexts(symbol: IBaseHalfBoardSchematicSymbol): Box[] {
	return symbol.shapes.filter(shape => shape.kind === 'text').map(baseHalfBoardSchematicShapeBox);
}
