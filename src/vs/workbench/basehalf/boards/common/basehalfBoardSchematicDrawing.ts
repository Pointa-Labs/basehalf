/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardVec2 } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { BaseHalfBoardSchematicShape, IBaseHalfBoardSchematic } from '../../../../platform/basehalfBoards/common/basehalfBoardSchematic.js';
import { IBaseHalfBoardShownDisplay } from './basehalfBoardDisplays.js';
import { IBaseHalfBoardSelection } from './basehalfBoardViewState.js';
import { IBaseHalfBoardRunNetData, IBaseHalfBoardRunPartData } from './basehalfBoardWorkerProtocol.js';

/**
 * What the schematic of a board draws, in the order it draws it
 * (docs/specs/schematic.md, "The projection" and "A run in the
 * schematic"): the symbols, the crosses of pins left open, the wires with
 * their dots, the labels and the flags, and over them what is selected,
 * what a running board does, and the marks of what is not right. A list in
 * the sheet's steps, which the view paints at the pixels of the screen.
 */

/**
 * What something is painted with, each a colour of the theme's: the lines
 * and the texts of the sheet, the flags, what is selected, a net that is
 * high, low, or of no level while the board runs, a lit light, and the
 * marks of what is not right.
 */
export type BaseHalfBoardSchematicInk = 'line' | 'flag' | 'selected' | 'high' | 'low' | 'unknown' | 'lit' | 'warning';

/** How wide a line is drawn: a symbol's, a wire's, or a wire half as wide again, as a net that is high or selected. */
export type BaseHalfBoardSchematicWeight = 'line' | 'wire' | 'strong';

export type BaseHalfBoardSchematicDrawItem =
	/**
	 * A shape of the sheet; a dashed one is of a net of no level. A shape
	 * with `pulses` is drawn in pieces, each that share of a step, over the
	 * same shape in the ink of a low net: the wire of a net that switches
	 * faster than the eye follows, high that share of the time.
	 */
	| { readonly kind: 'shape'; readonly shape: BaseHalfBoardSchematicShape; readonly ink: BaseHalfBoardSchematicInk; readonly weight: BaseHalfBoardSchematicWeight; readonly dashed: boolean; readonly pulses?: number; readonly of: string }
	/** A lit light: its body filled and a glow around it, at its strength from 0 to 1. */
	| { readonly kind: 'light'; readonly part: string; readonly polygon: readonly BaseHalfBoardVec2[]; readonly at: BaseHalfBoardVec2; readonly radius: number; readonly strength: number }
	/** A display's panel in the box of its symbol (D207): its top left, top right, and bottom left corners on the sheet, and what it shows. */
	| { readonly kind: 'display'; readonly part: string; readonly corners: readonly [BaseHalfBoardVec2, BaseHalfBoardVec2, BaseHalfBoardVec2]; readonly shown: IBaseHalfBoardShownDisplay }
	/** A turning motor's arrow around its circle, forward with the clock. */
	| { readonly kind: 'turning'; readonly part: string; readonly at: BaseHalfBoardVec2; readonly radius: number; readonly forward: boolean }
	/** A text a running board writes: a net's voltage in its tag, or a motor's speed, its baseline placed at `at` as `align` says. */
	| { readonly kind: 'reading'; readonly text: string; readonly at: BaseHalfBoardVec2; readonly align: 'left' | 'center' | 'right'; readonly ink: BaseHalfBoardSchematicInk; readonly of: string }
	/** The small mark at the place of a finding. */
	| { readonly kind: 'mark'; readonly at: BaseHalfBoardVec2 }
	/** The ring around the place of the finding whose line was clicked. */
	| { readonly kind: 'ring'; readonly at: BaseHalfBoardVec2 };

/** What a running board does, as the schematic draws it. */
export interface IBaseHalfBoardSchematicRunState {
	readonly nets: ReadonlyMap<string, IBaseHalfBoardRunNetData>;
	readonly parts: ReadonlyMap<string, IBaseHalfBoardRunPartData>;
	readonly lights: ReadonlyMap<string, number>;
	/** What each display shows, by its part (D207). */
	readonly displays?: ReadonlyMap<string, IBaseHalfBoardShownDisplay>;
	/** The button the pointer holds down. */
	readonly pressed?: string;
}

export interface IBaseHalfBoardSchematicDrawingOptions {
	readonly selection?: IBaseHalfBoardSelection;
	/** The places of the findings, which carry a mark while the board is not right. */
	readonly marks?: readonly BaseHalfBoardVec2[];
	/** The place of the finding whose line was clicked. */
	readonly ring?: BaseHalfBoardVec2;
	/** While the board runs. */
	readonly run?: IBaseHalfBoardSchematicRunState;
}

/** A voltage as a tag writes it: three figures and its unit. */
export function baseHalfBoardSchematicVolts(volts: number): string {
	return `${Number(volts.toPrecision(3))} V`;
}

/** A current as the view says it: in amperes or milliamperes, three figures. */
export function baseHalfBoardSchematicAmps(amps: number): string {
	const size = Math.abs(amps);
	if (size === 0) {
		return '0 A';
	}
	if (size < 1e-3) {
		return `${Number((amps * 1e6).toPrecision(3))} \u00b5A`;
	}
	if (size < 1) {
		return `${Number((amps * 1e3).toPrecision(3))} mA`;
	}
	return `${Number(amps.toPrecision(3))} A`;
}

/** A motor's speed or a servo's angle as the schematic writes it beside the motor. */
export function baseHalfBoardSchematicMotion(state: IBaseHalfBoardRunPartData | undefined): string | undefined {
	if (state?.angle !== undefined) {
		return `${state.angle}\u00b0`;
	}
	if (state?.rpm !== undefined && Math.abs(state.rpm) >= 0.05) {
		return `${Number(Math.abs(state.rpm).toPrecision(3))} rpm`;
	}
	return undefined;
}

/** The least and the most share of a step that the high pieces of a net that switches take, so that both its levels are seen. */
const PULSES_LEAST = 0.2;
const PULSES_MOST = 0.8;

/** How a net is drawn: its ink and its width, dashed where it has no level, and in pieces of the high ink over the low where it switches fast. */
interface INetLook {
	readonly ink: BaseHalfBoardSchematicInk;
	readonly weight: BaseHalfBoardSchematicWeight;
	readonly dashed: boolean;
	readonly pulses?: number;
}

/** The look of a net while the board runs: by its level, of no level where the run knows none, and by its share of the time high where it switches fast. */
function lookOfNet(state: IBaseHalfBoardRunNetData | undefined): INetLook | undefined {
	if (!state) {
		return undefined;
	}
	if (state.high !== undefined) {
		return { ink: 'high', weight: 'strong', dashed: false, pulses: Math.min(PULSES_MOST, Math.max(PULSES_LEAST, state.high)) };
	}
	switch (state.level) {
		case 'high': return { ink: 'high', weight: 'strong', dashed: false };
		case 'low': return { ink: 'low', weight: 'wire', dashed: false };
		default: return { ink: 'unknown', weight: 'wire', dashed: true };
	}
}

/** What a net's reading says of its level: `high`, `low`, `no level`, or how much of the time it is high while it switches. */
export function baseHalfBoardSchematicLevel(state: IBaseHalfBoardRunNetData): 'high' | 'low' | 'no level' | { readonly switching: number } {
	if (state.high !== undefined) {
		return { switching: Math.round(state.high * 100) };
	}
	return state.level === 'high' ? 'high' : state.level === 'low' ? 'low' : 'no level';
}

export function baseHalfBoardSchematicDrawing(schematic: IBaseHalfBoardSchematic, options: IBaseHalfBoardSchematicDrawingOptions): BaseHalfBoardSchematicDrawItem[] {
	const items: BaseHalfBoardSchematicDrawItem[] = [];
	const selection = options.selection;
	const run = options.run;
	const selectedPart = selection?.part;
	const selectedNet = selection?.part === undefined ? selection?.net : undefined;
	const selectedPin = selection?.part === undefined ? selection?.pin : undefined;
	const shape = (one: BaseHalfBoardSchematicShape, ink: BaseHalfBoardSchematicInk, weight: BaseHalfBoardSchematicWeight, of: string, dashed = false) => items.push({ kind: 'shape', shape: one, ink, weight, dashed, of });
	/** How a net's wires, pins, and labels are drawn: selected, by its state while the board runs, or as at rest. */
	const netInk = (net: string | undefined): INetLook => {
		if (net !== undefined && net === selectedNet) {
			return { ink: 'selected', weight: 'strong', dashed: false };
		}
		return (net !== undefined ? lookOfNet(run?.nets.get(net)) : undefined) ?? { ink: 'line', weight: 'wire', dashed: false };
	};
	/** A line of a net in its look: one that switches fast in pieces of the high ink over the low. */
	const netLine = (one: BaseHalfBoardSchematicShape, look: INetLook, of: string, weight: BaseHalfBoardSchematicWeight = look.weight) => {
		if (look.pulses === undefined) {
			shape(one, look.ink, weight, of, look.dashed);
			return;
		}
		shape(one, 'low', weight === 'strong' ? 'wire' : weight, of);
		items.push({ kind: 'shape', shape: one, ink: 'high', weight, dashed: false, pulses: look.pulses, of });
	};

	// The symbols: a selected part in the colour of what is selected; a switch by whether it is closed now.
	for (const symbol of schematic.symbols) {
		const ink: BaseHalfBoardSchematicInk = symbol.part === selectedPart ? 'selected' : 'line';
		for (const one of symbol.shapes) {
			shape(one, ink, 'line', symbol.part);
		}
		if (symbol.contact) {
			const pressed = run?.pressed === symbol.part;
			const closed = symbol.contact.closedAtRest !== pressed;
			for (const one of closed ? symbol.contact.closed : symbol.contact.open) {
				shape(one, ink, 'line', symbol.part);
			}
		}
		// A pin's stem is drawn again in its net's ink where the net is selected or has a state, and the pin of a selected pin stronger still.
		for (const pin of symbol.pins) {
			if (pin.open) {
				const [x, y] = pin.at;
				shape({ kind: 'line', points: [[x - 0.3, y - 0.3], [x + 0.3, y + 0.3]] }, ink, 'line', symbol.part);
				shape({ kind: 'line', points: [[x - 0.3, y + 0.3], [x + 0.3, y - 0.3]] }, ink, 'line', symbol.part);
				continue;
			}
			const look = netInk(pin.net);
			const own = pin.pin === selectedPin && pin.net === selectedNet;
			const stem: BaseHalfBoardSchematicShape = { kind: 'line', points: [pin.base, pin.at] };
			if (own || (look.ink === 'line' && selectedPin !== undefined && selectedNet === undefined && pin.pin === selectedPin)) {
				shape(stem, 'selected', own ? 'strong' : look.weight, pin.net ?? pin.pin);
			} else if (look.ink !== 'line') {
				netLine(stem, look, pin.net ?? pin.pin);
			}
		}
	}

	// The wires and their dots, each in its net's ink.
	for (const wire of schematic.wires) {
		netLine({ kind: 'line', points: wire.points }, netInk(wire.net), wire.net);
	}
	for (const junction of schematic.junctions) {
		const look = netInk(junction.net);
		shape({ kind: 'circle', at: junction.at, radius: look.weight === 'strong' ? 0.2 : 0.16, fill: true }, look.ink, 'wire', junction.net);
	}
	// The labels, in their net's ink; the flags, in their own, or selected.
	for (const label of schematic.labels) {
		const look = netInk(label.net);
		for (const one of label.shapes) {
			if (one.kind === 'text') {
				shape(one, look.ink, 'line', label.net);
			} else {
				netLine(one, look, label.net, look.weight === 'strong' ? 'strong' : 'line');
			}
		}
	}
	for (const flag of schematic.flags) {
		const ink: BaseHalfBoardSchematicInk = flag.net === selectedNet ? 'selected' : 'flag';
		for (const one of flag.shapes) {
			shape(one, ink, flag.net === selectedNet ? 'strong' : 'line', flag.net);
		}
	}

	if (run) {
		// The lights that are lit, over their symbols.
		for (const symbol of schematic.symbols) {
			const strength = symbol.light ? run.lights.get(symbol.part) ?? 0 : 0;
			if (symbol.light && strength > 0) {
				items.push({ kind: 'light', part: symbol.part, polygon: symbol.light.polygon, at: symbol.light.at, radius: symbol.light.radius, strength: Math.min(1, strength) });
			}
		}
		// Each display's panel in the room its box keeps for it, under its title and between its pins' names (D207).
		for (const symbol of schematic.symbols) {
			const shown = run.displays?.get(symbol.part);
			if (!shown || !symbol.panel) {
				continue;
			}
			const [left, top, right, bottom] = symbol.panel;
			items.push({ kind: 'display', part: symbol.part, shown, corners: [[left, top], [right, top], [left, bottom]] });
		}
		// The motors that turn, each with its arrow and its speed; a servo with its angle.
		for (const symbol of schematic.symbols) {
			if (!symbol.motor) {
				continue;
			}
			// A stepper motor turns by its driver's steps.
			const state = run.parts.get(symbol.motor.of ?? symbol.part);
			const motion = baseHalfBoardSchematicMotion(state);
			if (state?.rpm !== undefined && Math.abs(state.rpm) >= 0.05) {
				items.push({ kind: 'turning', part: symbol.part, at: symbol.motor.at, radius: symbol.motor.radius, forward: state.rpm > 0 });
			}
			if (motion !== undefined) {
				items.push({ kind: 'reading', text: motion, at: symbol.motor.text, align: symbol.motor.align, ink: 'line', of: symbol.part });
			}
		}
		// Each net's voltage in its tag.
		for (const tag of schematic.tags) {
			const state = run.nets.get(tag.net);
			if (state?.volts !== undefined) {
				items.push({ kind: 'reading', text: baseHalfBoardSchematicVolts(state.volts), at: tag.at, align: 'left', ink: netInk(tag.net).ink, of: tag.net });
			}
		}
	}

	// What is not right is marked last.
	for (const at of options.marks ?? []) {
		items.push({ kind: 'mark', at });
	}
	if (options.ring) {
		items.push({ kind: 'ring', at: options.ring });
	}
	return items;
}
