/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { BaseHalfBoardVec2, BaseHalfBoardSide } from './basehalfBoardFormat.js';

/**
 * The copper of a net and its current (docs/specs/board-running.md, "The
 * copper of a net and its current", D191): the width of copper a current
 * needs to warm no more than the board's `rise` above the air, by the curves
 * of IPC-2221's chart of conductor current against cross-section, and the
 * hold of the copper at each pin of a net to the most current that pin puts
 * into its net or takes from it. The currents of a run tell the hold each
 * pin's current at each moment they take; the copper at a pin is answered
 * by what the run is given (`IBaseHalfBoardCopperAt`).
 */

/** The constant of IPC-2221's curves for a conductor on an outer layer, and for one on an inner layer. */
export const BASEHALF_BOARD_IPC_EXTERNAL = 0.048;
export const BASEHALF_BOARD_IPC_INTERNAL = 0.024;

/** A mil, a thousandth of an inch, in millimetres: IPC-2221's curves take a cross-section in square mils. */
const MIL = 0.0254;

/**
 * The width of copper of a thickness that carries a current while it warms
 * by `rise` degrees above the air, by I = k * rise^0.44 * A^0.725, in millimetres.
 * A board of BaseHalf has two layers, both external.
 */
export function baseHalfBoardWidthFor(amps: number, rise: number, thickness: number, k = BASEHALF_BOARD_IPC_EXTERNAL): number {
	if (!(amps > 0)) {
		return 0;
	}
	const squareMils = Math.pow(amps / (k * Math.pow(rise, 0.44)), 1 / 0.725);
	return squareMils * MIL * MIL / thickness;
}

/** The current a width of copper of a thickness carries while it warms by `rise` degrees, in amperes: the same curves the other way. */
export function baseHalfBoardAmpsFor(width: number, rise: number, thickness: number, k = BASEHALF_BOARD_IPC_EXTERNAL): number {
	return width > 0 ? k * Math.pow(rise, 0.44) * Math.pow(width * thickness / (MIL * MIL), 0.725) : 0;
}

/** The copper at a pin of a net, the narrowest place its current takes. */
export interface IBaseHalfBoardCopperWidth {
	/** Its width in millimetres, on both sides together. */
	readonly width: number;
	/** Whether it was measured on the board's copper, as for a net with a pour, or is the net's width. */
	readonly measured: boolean;
	/** For a measured width: where its narrowest place is, and on which side the most of it lies. */
	readonly at?: BaseHalfBoardVec2;
	readonly side?: BaseHalfBoardSide;
}

/**
 * What a run is given of the board's copper (D191): the rule, and the copper
 * at a pin. `at` answers the copper at the pin of a part on a net, for a
 * current that needs `needed` mm of it: nothing where the copper there is
 * not known, as of a net with a pour on a board whose copper was not drawn.
 * It may build the board, once, when a net with a pour is first asked.
 */
export interface IBaseHalfBoardCopperAt {
	readonly copper: number;
	readonly rise: number;
	at(net: string, part: string, needed: number): IBaseHalfBoardCopperWidth | 'not measured' | undefined;
}

function figure(value: number): number {
	return value === 0 ? 0 : Number(value.toPrecision(3));
}

function ampsText(value: number): string {
	return Math.abs(value) >= 1 ? `${figure(value)} A` : `${figure(value * 1000)} mA`;
}

/** A width rounded up to two figures, as a fix says it of what is the least: "or more". */
function upToTwoFigures(value: number): number {
	const step = 10 ** (Math.floor(Math.log10(value)) - 1);
	return Number((Math.ceil(value / step - 1e-9) * step).toPrecision(2));
}

/** What the hold says of a net: at the pin where its copper is narrowest for its current. */
export interface IBaseHalfBoardCopperFinding {
	readonly pin: string;
	readonly message: string;
}

/**
 * Whether a pin's current is more than the most it carried before, beyond
 * its last digits: only such a current is taken by the hold. The currents of
 * a run keep each pin's most by it too, and tell the hold only a net that has
 * such a pin, of which the hold takes something.
 */
export function baseHalfBoardCopperCarriesMore(amps: number, most: number): boolean {
	return amps > most * (1 + 1e-9) + 1e-12;
}

/** A pin of a part on a net with the current it carries at a moment. */
export interface IBaseHalfBoardPinCurrent {
	readonly part: string;
	readonly pin: string;
	readonly amps: number;
}

/**
 * The hold of the copper of each net at each of its pins: the most current
 * of a pin, from the moment it first came to it, against the copper there.
 * A net is found once, at the pin whose copper is narrowest for its current,
 * with the other pins of the net that are too narrow at that moment.
 */
export class BaseHalfBoardCopperHold {

	private readonly most = new Map<string, number>();
	private readonly found = new Set<string>();
	private readonly widths = new Map<string, IBaseHalfBoardCopperWidth | 'not measured' | undefined>();
	/** The pins whose copper is not known, which the report says. */
	private readonly unmeasured = new Set<string>();

	constructor(private readonly copper: IBaseHalfBoardCopperAt) { }

	/** The pins of a net carry these currents at this moment: held where one is more than its most before. */
	carry(net: string, pins: readonly IBaseHalfBoardPinCurrent[]): IBaseHalfBoardCopperFinding | undefined {
		if (this.found.has(net)) {
			return undefined;
		}
		const { copper, rise } = this.copper;
		const over: { readonly pin: string; readonly amps: number; readonly needed: number; readonly width: IBaseHalfBoardCopperWidth }[] = [];
		for (const { part, pin, amps } of pins) {
			const key = `${net}|${part}`;
			const before = this.most.get(key) ?? 0;
			if (!baseHalfBoardCopperCarriesMore(amps, before)) {
				continue;
			}
			this.most.set(key, amps);
			const needed = baseHalfBoardWidthFor(amps, rise, copper);
			let width = this.widths.get(key);
			// The copper at a pin is the same through the run: asked again only where a current wants more than the net's width.
			if (!this.widths.has(key) || (width !== undefined && width !== 'not measured' && !width.measured && needed > width.width)) {
				width = this.copper.at(net, part, needed);
				this.widths.set(key, width);
			}
			if (width === 'not measured') {
				this.unmeasured.add(pin);
			} else if (width !== undefined && needed > width.width * (1 + 1e-9)) {
				over.push({ pin, amps, needed, width });
			}
		}
		if (over.length === 0) {
			return undefined;
		}
		this.found.add(net);
		// The pin where the copper is narrowest for its current is the place; a net without a pour is as narrow at each pin.
		over.sort((a, b) => b.needed / b.width.width - a.needed / a.width.width);
		const worst = over[0];
		const thick = `${figure(copper)} mm`;
		const asked = `The copper of the net "${net}" at ${worst.pin} carries ${ampsText(worst.amps)}, which needs ${figure(worst.needed)} mm of copper ${thick} thick to warm no more than ${figure(rise)} \u00b0C above the air (IPC-2221, outer layers)`;
		const thicker = `thicker copper ("copper": ${figure(copper * 2)} in the rules)`;
		if (!worst.width.measured) {
			return { pin: worst.pin, message: `${asked}; its traces are ${figure(worst.width.width)} mm wide. A "width" of ${upToTwoFigures(worst.needed)} mm or more for the net, ${thicker}, or a larger "rise" keeps it in its rating.` };
		}
		const place = (width: IBaseHalfBoardCopperWidth) => width.at ? `, at [${figure(width.at[0])}, ${figure(width.at[1])}]${width.side ? ` on the ${width.side}` : ''}` : '';
		const others = over.slice(1).filter(one => one.width.measured).map(one => ` At ${one.pin} it is ${figure(one.width.width)} mm wide for ${ampsText(one.amps)}, which needs ${figure(one.needed)} mm${place(one.width)}.`);
		return {
			pin: worst.pin,
			message: `${asked}; at its narrowest, within 5 mm of the pin, its copper is ${figure(worst.width.width)} mm wide on both sides together${place(worst.width)}.${others.join('')} Wider copper there, ${thicker}, or a larger "rise" keeps it in its rating.`
		};
	}

	/** The pins whose copper could not be measured, for the report's note. */
	notMeasured(): readonly string[] {
		return [...this.unmeasured];
	}
}
