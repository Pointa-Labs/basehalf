/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldUsedBoard } from '../../basehalfWorlds/common/basehalfWorldFiles.js';
import { BASEHALF_WORLD_BOARD_PART_COLOR, BaseHalfWorldProfile, BaseHalfWorldStep, BaseHalfWorldVec2, IBaseHalfWorldPlane } from '../../basehalfWorlds/common/basehalfWorldFormat.js';
import { BASEHALF_BOARD_LEAD_LENGTH, BaseHalfBoardFootprintLibrary, BaseHalfBoardVec2, IBaseHalfBoard } from './basehalfBoardFormat.js';
import { roundBaseHalfBoardNumber } from './basehalfBoardGeometry.js';
import { IBaseHalfBoardLayout, layOutBaseHalfBoard } from './basehalfBoardLayout.js';
import { readBaseHalfBoard } from './basehalfBoardReader.js';
import { IBaseHalfWorldSharedFiles } from '../../basehalfWorlds/common/basehalfWorldShared.js';

/**
 * A board as a solid of a world (docs/specs/worlds.md, "A board in a
 * world"): the steps of a world file that make it, in the board's own
 * directions, with `z = 0` at the board's bottom. The engine of worlds builds
 * them as it builds the steps of any object, so the faces are named as steps
 * name them and an unchanged board is not built again. The copper is no part
 * of the solid, and nothing here draws any.
 */

/** The name of the step that makes the board itself. */
export const BASEHALF_BOARD_SOLID_NAME = 'board';

/** How far the solid that cuts a hole reaches beyond each side of the board, so that no face of it lies in a face of the board. */
const HOLE_REACH = 1;

/** The plane of the board's bottom, seen from the top: `x` to the right, `y` away, the normal up. */
const FROM_TOP: IBaseHalfWorldPlane = { origin: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], normal: [0, 0, 1] };

/** The same plane seen from below, turned over about `x`: the normal is down, so that a part of the bottom is raised away from the board. */
const FROM_BELOW: IBaseHalfWorldPlane = { origin: [0, 0, 0], u: [1, 0, 0], v: [0, -1, 0], normal: [0, 0, -1] };

/**
 * The outline of the place a part takes as the points of a profile: no point
 * twice in a row, and counter to the clock. Nothing for what encloses no
 * area.
 */
function profilePoints(body: readonly BaseHalfBoardVec2[], mirrored: boolean): BaseHalfWorldVec2[] | undefined {
	const points: BaseHalfWorldVec2[] = [];
	for (const [x, y] of body) {
		const point: BaseHalfWorldVec2 = [x, mirrored ? -y : y];
		const before = points[points.length - 1];
		if (!before || Math.hypot(point[0] - before[0], point[1] - before[1]) > 1e-9) {
			points.push(point);
		}
	}
	if (points.length > 1 && Math.hypot(points[0][0] - points[points.length - 1][0], points[0][1] - points[points.length - 1][1]) <= 1e-9) {
		points.pop();
	}
	let twiceArea = 0;
	points.forEach((point, index) => {
		const next = points[(index + 1) % points.length];
		twiceArea += point[0] * next[1] - next[0] * point[1];
	});
	if (points.length < 3 || Math.abs(twiceArea) < 1e-9) {
		return undefined;
	}
	return twiceArea < 0 ? points.reverse() : points;
}

/**
 * The steps that make a board's solid:
 * - `board`, the outline between the bottom at `z = 0` and the top at the
 *   board's thickness;
 * - a hole for each hole that carries no copper, cut through the board: one
 *   of the file by its name, one of a footprint by the name of its part,
 *   `-hole`, and its number in the part, from 1;
 * - each part that has a height, by its name: its own body where the file
 *   gives it, and else the place its footprint takes, raised from the board
 *   by that height on the part's side. Its face `end`
 *   is the one away from the board;
 * - the leads of each part that is placed, part by part (D176): under each
 *   of its pads with a hole, the outline of the hole from the middle of the
 *   board to the part's `leads` beyond the board's face away from the part.
 *   The leads of a part that are one solid are one step, `J2-leads`, a copy
 *   for each lead after the first; leads of another size or turn are
 *   `J2-leads2` and so on, in the order of their first pad.
 *
 * A part or a hole of the file may have a name that is made here (`board`,
 * `J1-hole1`); the name made here then gets `_` after it.
 */
export function baseHalfBoardSolidSteps(board: IBaseHalfBoard, layout: IBaseHalfBoardLayout = layOutBaseHalfBoard(board)): BaseHalfWorldStep[] {
	const taken = new Set<string>([...board.parts.map(part => part.name), ...board.holes.map(hole => hole.name)]);
	const made = (name: string) => {
		while (taken.has(name)) {
			name += '_';
		}
		taken.add(name);
		return name;
	};
	const thickness = layout.thickness;
	const steps: BaseHalfWorldStep[] = [{
		name: made(BASEHALF_BOARD_SOLID_NAME), line: 1, path: 'outline',
		do: 'extrude', mode: 'add', copies: [], plane: FROM_TOP, on: undefined, profile: board.outline, span: [0, thickness]
	}];

	// The holes of the file come first in the layout, in the order of the file; those of the footprints follow, part by part.
	const partOfName = new Map(board.parts.map(part => [part.name, part]));
	const holesOfPart = new Map<string, number>();
	layout.holes.forEach((hole, index) => {
		let name: string, line: number, path: string;
		if (hole.part === undefined) {
			const written = board.holes[index];
			[name, line, path] = [hole.name, written.line, written.path];
		} else {
			const number = (holesOfPart.get(hole.part) ?? 0) + 1;
			holesOfPart.set(hole.part, number);
			const part = partOfName.get(hole.part)!;
			[name, line, path] = [made(`${hole.part}-hole${number}`), part.line, `${part.path}.footprint`];
		}
		steps.push({
			name, line, path,
			do: 'cylinder', mode: 'cut', copies: [],
			from: [hole.at[0], hole.at[1], -HOLE_REACH], to: [hole.at[0], hole.at[1], thickness + HOLE_REACH], radius: hole.diameter / 2
		});
	});

	board.parts.forEach((part, index) => {
		if (part.height === undefined || part.height <= 0) {
			return;
		}
		const bottom = part.side === 'bottom';
		// The part's own body where the file gives it, and else the place its footprint takes.
		const points = profilePoints(layout.parts[index].ownBody ?? layout.parts[index].body, bottom);
		if (!points) {
			return;
		}
		steps.push({
			name: part.name, line: part.line, path: part.path,
			do: 'extrude', mode: 'add', copies: [], color: BASEHALF_WORLD_BOARD_PART_COLOR, plane: bottom ? FROM_BELOW : FROM_TOP, on: undefined,
			profile: { kind: 'polygon', points, round: 0 },
			span: bottom ? [0, part.height] : [thickness, thickness + part.height]
		});
	});

	board.parts.forEach((part, index) => {
		const length = part.leads ?? BASEHALF_BOARD_LEAD_LENGTH;
		if (!part.placed || length <= 0) {
			return;
		}
		// The leads that are one solid: the outline of their hole and how far it is turned on the board.
		const kinds: { readonly key: string; readonly profile: BaseHalfWorldProfile; readonly angle: number; readonly at: BaseHalfBoardVec2[] }[] = [];
		for (const padIndex of layout.parts[index].pads) {
			const pad = layout.pads[padIndex];
			if (!pad.drill) {
				continue;
			}
			const [width, height] = pad.drill;
			const round = Math.abs(width - height) < 1e-9;
			// A slot lies along its longer side, and is the same after half a turn.
			const angle = round ? 0 : roundBaseHalfBoardNumber(((height > width ? pad.rotate + 90 : pad.rotate) % 180 + 180) % 180);
			const profile: BaseHalfWorldProfile = round
				? { kind: 'circle', radius: width / 2, center: [0, 0] }
				: { kind: 'slot', length: Math.max(width, height), width: Math.min(width, height), center: [0, 0] };
			const key = JSON.stringify([profile, angle]);
			const kind = kinds.find(each => each.key === key);
			if (kind) {
				kind.at.push(pad.at);
			} else {
				kinds.push({ key, profile, angle, at: [pad.at] });
			}
		}
		kinds.forEach((kind, number) => {
			const [x, y] = kind.at[0];
			const turned = kind.angle * Math.PI / 180;
			const [cos, sin] = [Math.cos(turned), Math.sin(turned)];
			// Under the board for a part on the top, in a plane that looks down; over it for a part on the bottom.
			const plane: IBaseHalfWorldPlane = part.side === 'bottom'
				? { origin: [x, y, thickness], u: [cos, sin, 0], v: [-sin, cos, 0], normal: [0, 0, 1] }
				: { origin: [x, y, 0], u: [cos, sin, 0], v: [sin, -cos, 0], normal: [0, 0, -1] };
			steps.push({
				name: made(`${part.name}-leads${number === 0 ? '' : number + 1}`), line: part.line, path: `${part.path}.footprint`,
				do: 'extrude', mode: 'add', color: BASEHALF_WORLD_BOARD_PART_COLOR, plane, on: undefined, profile: kind.profile,
				// From the middle of the board, so that no face of a lead lies in a face of the board.
				span: [-thickness / 2, length],
				copies: kind.at.slice(1).map(([atX, atY]) => ({ turn: undefined, move: [roundBaseHalfBoardNumber(atX - x), roundBaseHalfBoardNumber(atY - y), 0] }))
			});
		});
	});
	return steps;
}

/**
 * Reads the text of a board file for a world that names it: the steps of the
 * board's solid, or, for a file with an error, the first error in words that
 * follow the file's name.
 */
export function readBaseHalfBoardForWorld(text: string, footprints: BaseHalfBoardFootprintLibrary, shared?: IBaseHalfWorldSharedFiles): BaseHalfWorldUsedBoard {
	const reading = readBaseHalfBoard(text, footprints, shared);
	if (!reading.board) {
		const first = reading.errors[0];
		return { problem: first ? `has an error on line ${first.line}: ${first.message}` : 'is not a board' };
	}
	return { steps: baseHalfBoardSolidSteps(reading.board) };
}
