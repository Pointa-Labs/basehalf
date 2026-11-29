/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardSide, BaseHalfBoardVec2, IBaseHalfBoard, IBaseHalfBoardFootprint, IBaseHalfBoardPart, IBaseHalfBoardRules, IBaseHalfBoardThermal } from './basehalfBoardFormat.js';
import { IBaseHalfBoardShape, baseHalfBoardOutlinePolygon, baseHalfBoardRoundedRect, baseHalfBoardShapeBox, roundBaseHalfBoardNumber, turnBaseHalfBoardPoint } from './basehalfBoardGeometry.js';
import { IBaseHalfBoardLine, baseHalfBoardPrintBounds, printBaseHalfBoardLines } from './basehalfBoardPrintedLines.js';

/**
 * A board laid out: every pad where its part stands, with the net it is in
 * (docs/specs/boards.md, "Building", step 1). A part is its footprint, turned
 * counter to the clock seen from the top, and moved to where it stands; a
 * part on the bottom is first mirrored from left to right, as a part looks
 * that is seen through the board.
 */

/** One pad on the board. */
export interface IBaseHalfBoardPad {
	readonly part: string;
	/** The number of the pad's pin. */
	readonly pin: string;
	/** The pin as a finding names it: `U1.VIN` where the file names the pin, `R1.2` otherwise, and `J1 (no number)` for a pad without a number. */
	readonly name: string;
	/** The net the pad is in, or nothing for a pad that no net names. */
	readonly net: string | undefined;
	/** Whether the file says that the pad's pin is left without a connection on purpose. */
	readonly open: boolean;
	readonly at: BaseHalfBoardVec2;
	/** The width and the height of the pad, before it is turned. */
	readonly size: BaseHalfBoardVec2;
	/** The radius of the pad's corners. */
	readonly round: number;
	/** How far the pad is turned on the board, counter to the clock seen from the top; from 0 to 180. */
	readonly rotate: number;
	/** The sides the pad has copper on. */
	readonly sides: readonly BaseHalfBoardSide[];
	/** The hole through the pad as its width and height, turned as the pad is. */
	readonly drill: BaseHalfBoardVec2 | undefined;
	/** The corners of a pad that is no rectangle, on the board. */
	readonly corners: readonly BaseHalfBoardVec2[] | undefined;
}

/** A hole through the board that carries no copper. */
export interface IBaseHalfBoardLaidHole {
	/** The hole's name in the file, or its part's name for a hole of a footprint. */
	readonly name: string;
	/** The part whose footprint has the hole, or nothing for a hole of the board. */
	readonly part: string | undefined;
	readonly at: BaseHalfBoardVec2;
	readonly diameter: number;
}

export interface IBaseHalfBoardLaidPart {
	readonly name: string;
	readonly side: BaseHalfBoardSide;
	readonly at: BaseHalfBoardVec2;
	readonly rotate: number;
	/** The outline of the place the part takes on the board. */
	readonly body: readonly BaseHalfBoardVec2[];
	/** The outline of the part's own body, for a part whose file gives it. */
	readonly ownBody?: readonly BaseHalfBoardVec2[];
	readonly overEdge: boolean;
	/** Whether something is put on the part's pads. */
	readonly placed: boolean;
	/** The part's pads, by their place in the layout's `pads`. */
	readonly pads: readonly number[];
	/**
	 * The lines printed on the board beside the part, as they are printed
	 * (Boards, "Printed lines"): each at least the board's `silkWidth` wide,
	 * and cut where it would come near a pad or a hole whose mask is open, or
	 * the board's edge, or lie off the board.
	 */
	readonly lines: readonly IBaseHalfBoardLine[];
	/** The same lines about the footprint's origin, before the part is turned, mirrored, or moved: as a KiCad footprint holds them. */
	readonly footprintLines: readonly IBaseHalfBoardLine[];
}

export interface IBaseHalfBoardLaidNet {
	readonly name: string;
	/** The width of the net's traces. */
	readonly width: number;
	/** The net's pads, by their place in the layout's `pads`. */
	readonly pads: readonly number[];
}

/** A copper area as it is poured (Boards, "Pours"): its outline as a polygon. */
export interface IBaseHalfBoardLaidPour {
	readonly net: string;
	readonly sides: readonly BaseHalfBoardSide[];
	readonly clearance: number;
	readonly thermal: IBaseHalfBoardThermal | undefined;
	readonly width: number;
	/** The polygon the pour is poured within, or nothing for the whole board. */
	readonly outline: readonly BaseHalfBoardVec2[] | undefined;
	/** Whether it carries its net in place of traces (Boards, "A net carried by its pour", D177). */
	readonly carries: boolean;
}

export interface IBaseHalfBoardLayout {
	/** The board's outline as a polygon. */
	readonly outline: readonly BaseHalfBoardVec2[];
	readonly thickness: number;
	readonly rules: IBaseHalfBoardRules;
	readonly parts: readonly IBaseHalfBoardLaidPart[];
	readonly pads: readonly IBaseHalfBoardPad[];
	readonly holes: readonly IBaseHalfBoardLaidHole[];
	readonly nets: readonly IBaseHalfBoardLaidNet[];
	/** The copper areas, in the order of the file: there only for a board that has some. */
	readonly pours?: readonly IBaseHalfBoardLaidPour[];
}

/** How a pad without a number is named after its part: it is no pin, and no net names it (Boards, "Footprints from KiCad files"). */
export const BASEHALF_BOARD_NO_NUMBER = '(no number)';

/** An angle from 0 up to, and not with, `turn`. */
function within(degrees: number, turn: number): number {
	const angle = ((degrees % turn) + turn) % turn;
	return roundBaseHalfBoardNumber(angle) === turn ? 0 : roundBaseHalfBoardNumber(angle);
}

/** Where a point of a part's footprint is on the board. */
/** The corners of a rectangle about a middle, counter to the clock. */
function rectangle(at: BaseHalfBoardVec2, size: BaseHalfBoardVec2): BaseHalfBoardVec2[] {
	const [x, y] = at, [w, d] = [size[0] / 2, size[1] / 2];
	return [[x - w, y - d], [x + w, y - d], [x + w, y + d], [x - w, y + d]];
}

function placement(part: IBaseHalfBoardPart): (point: BaseHalfBoardVec2) => BaseHalfBoardVec2 {
	const mirror = part.side === 'bottom' ? -1 : 1;
	return point => {
		const turned = turnBaseHalfBoardPoint([mirror * point[0], point[1]], part.rotate);
		return [roundBaseHalfBoardNumber(part.at[0] + turned[0]), roundBaseHalfBoardNumber(part.at[1] + turned[1])];
	};
}

/** The shape of a pad on the board. */
export function baseHalfBoardPadShape(pad: IBaseHalfBoardPad): IBaseHalfBoardShape {
	return pad.corners ? { points: pad.corners, radius: 0 } : baseHalfBoardRoundedRect(pad.at, pad.size, pad.round, pad.rotate);
}

/** The box around the pads and the holes of a footprint, for a footprint that says nothing of the place its part takes. */
export function baseHalfBoardFootprintPadBox(footprint: IBaseHalfBoardFootprint): BaseHalfBoardVec2[] {
	let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
	const grow = (min: BaseHalfBoardVec2, max: BaseHalfBoardVec2) => {
		minX = Math.min(minX, min[0]); minY = Math.min(minY, min[1]);
		maxX = Math.max(maxX, max[0]); maxY = Math.max(maxY, max[1]);
	};
	for (const pad of footprint.pads) {
		const shape: IBaseHalfBoardShape = pad.corners
			? { points: pad.corners.map(corner => [pad.at[0] + corner[0], pad.at[1] + corner[1]] as const), radius: 0 }
			: baseHalfBoardRoundedRect(pad.at, pad.size, pad.round, pad.rotate);
		const box = baseHalfBoardShapeBox(shape);
		grow(box.min, box.max);
	}
	for (const hole of footprint.holes) {
		grow([hole.at[0] - hole.diameter / 2, hole.at[1] - hole.diameter / 2], [hole.at[0] + hole.diameter / 2, hole.at[1] + hole.diameter / 2]);
	}
	if (!Number.isFinite(minX)) {
		return [[0, 0]];
	}
	return [[minX, minY], [maxX, minY], [maxX, maxY], [minX, maxY]];
}

export function layOutBaseHalfBoard(board: IBaseHalfBoard): IBaseHalfBoardLayout {
	// The net of each pad, by its part and its number: every pad of a pin is in the pin's net.
	const netOfPin = new Map<string, string>();
	for (const net of board.nets) {
		for (const pin of net.pins) {
			for (const pad of pin.pads) {
				netOfPin.set(`${pin.part}.${pad}`, net.name);
			}
		}
	}
	const open = new Set(board.open.flatMap(pin => pin.pads.map(pad => `${pin.part}.${pad}`)));
	const pads: IBaseHalfBoardPad[] = [];
	const holes: IBaseHalfBoardLaidHole[] = board.holes.map(hole => ({ name: hole.name, part: undefined, at: hole.at, diameter: hole.diameter }));
	// Each part's lines are printed once every pad is laid out: a line keeps away from the pads of every part of its side.
	const unprinted: { readonly part: IBaseHalfBoardPart; readonly place: (point: BaseHalfBoardVec2) => BaseHalfBoardVec2; readonly laid: Omit<IBaseHalfBoardLaidPart, 'lines' | 'footprintLines'> }[] = [];
	const padsOfNet = new Map<string, number[]>();
	for (const part of board.parts) {
		const place = placement(part);
		const mirrored = part.side === 'bottom';
		// The name a pin has in the file, by the number of each of its pads; the first name of a pad that has several.
		const nameOfPin = new Map<string, string>();
		for (const [name, pads] of part.pinPads) {
			for (const pad of pads) {
				if (!nameOfPin.has(pad)) {
					nameOfPin.set(pad, name);
				}
			}
		}
		const own: number[] = [];
		for (const pad of part.footprint.pads) {
			const net = netOfPin.get(`${part.name}.${pad.pin}`);
			own.push(pads.length);
			if (net !== undefined) {
				let list = padsOfNet.get(net);
				if (!list) {
					list = [];
					padsOfNet.set(net, list);
				}
				list.push(pads.length);
			}
			pads.push({
				part: part.name,
				pin: pad.pin,
				name: pad.pin === '' ? `${part.name} ${BASEHALF_BOARD_NO_NUMBER}` : `${part.name}.${nameOfPin.get(pad.pin) ?? pad.pin}`,
				net,
				open: open.has(`${part.name}.${pad.pin}`),
				at: place(pad.at),
				size: pad.size,
				round: pad.round,
				// A rectangle and a slot look the same after half a turn.
				rotate: within((mirrored ? -pad.rotate : pad.rotate) + part.rotate, 180),
				sides: pad.drill ? ['top', 'bottom'] : [part.side],
				drill: pad.drill,
				corners: pad.corners?.map(corner => place([pad.at[0] + corner[0], pad.at[1] + corner[1]]))
			});
		}
		for (const hole of part.footprint.holes) {
			holes.push({ name: part.name, part: part.name, at: place(hole.at), diameter: hole.diameter });
		}
		unprinted.push({
			part, place, laid: {
				name: part.name,
				side: part.side,
				at: part.at,
				rotate: within(part.rotate, 360),
				body: (part.footprint.body ?? baseHalfBoardFootprintPadBox(part.footprint)).map(place),
				...part.body ? { ownBody: rectangle(part.body.at, part.body.size).map(place) } : {},
				overEdge: part.footprint.overEdge,
				placed: part.placed,
				pads: own
			}
		});
	}
	const outline = baseHalfBoardOutlinePolygon(board.outline);
	// The mask is open over each pad on the sides it has copper on, and over each hole without copper (Boards, "Printed lines").
	const holeShapes = holes.map((hole): IBaseHalfBoardShape => ({ points: [hole.at], radius: hole.diameter / 2 }));
	const boundsOf = (side: BaseHalfBoardSide) => baseHalfBoardPrintBounds([...pads.filter(pad => pad.sides.includes(side)).map(baseHalfBoardPadShape), ...holeShapes], outline);
	const bounds = { top: boundsOf('top'), bottom: boundsOf('bottom') };
	const parts: IBaseHalfBoardLaidPart[] = unprinted.map(({ part, place, laid }) => {
		const printed = printBaseHalfBoardLines(part.footprint.lines.map(line => ({ points: line.points.map(place), own: line.points, width: line.width })), bounds[part.side], board.rules.silkWidth);
		return { ...laid, lines: printed.lines, footprintLines: printed.own };
	});
	return {
		outline,
		thickness: board.thickness,
		rules: board.rules,
		parts,
		pads,
		holes,
		nets: board.nets.map(net => ({ name: net.name, width: net.width, pads: padsOfNet.get(net.name) ?? [] })),
		...board.pours && board.pours.length > 0 ? {
			pours: board.pours.map(pour => ({
				net: pour.net, sides: pour.sides, clearance: pour.clearance, thermal: pour.thermal, width: pour.width,
				outline: pour.outline ? baseHalfBoardOutlinePolygon(pour.outline) : undefined, carries: pour.carries
			}))
		} : {}
	};
}
