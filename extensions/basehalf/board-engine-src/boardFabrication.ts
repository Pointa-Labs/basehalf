/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The files a factory takes (Boards, "The command for agents", `export`): the
// board and its copper are written as the elements of Circuit JSON, and the
// library `circuit-json-to-gerber` writes the Gerber and the drill files from
// them.

import type { AnyCircuitElement } from 'circuit-json';
import { convertCircuitJsonToExcellonDrillCommandLayers, convertCircuitJsonToGerberCommands, stringifyExcellonDrill, stringifyGerberCommandLayers } from 'circuit-json-to-gerber';
import type { IBaseHalfBoardCopper } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardCopper.js';
import type { IBaseHalfBoardFile } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardEngine.js';
import type { BaseHalfBoardVec2 } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardFormat.js';
import type { IBaseHalfBoardLayout, IBaseHalfBoardPad } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardLayout.js';
import { baseHalfBoardPolygonDepths } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardPolygons.js';

type Element = Record<string, unknown>;

/** A length that is 0 to a millionth of a millimetre. */
function none(value: number): boolean {
	return Math.abs(value) < 1e-6;
}

/**
 * A pad's sizes with the pad upright where a quarter turn makes it so: a pad
 * turned by 90 degrees is the pad with its width and height changed over,
 * which every reader of Gerber files draws alike.
 */
function upright(pad: IBaseHalfBoardPad): { readonly size: BaseHalfBoardVec2; readonly drill: BaseHalfBoardVec2 | undefined; readonly rotate: number } {
	if (none(pad.rotate - 90)) {
		return { size: [pad.size[1], pad.size[0]], drill: pad.drill ? [pad.drill[1], pad.drill[0]] : undefined, rotate: 0 };
	}
	return { size: pad.size, drill: pad.drill, rotate: none(pad.rotate) ? 0 : pad.rotate };
}

/** The shape of a pad without a hole, as the fields of a `pcb_smtpad` and of the paste on it. */
function surfaceShape(pad: IBaseHalfBoardPad): Element {
	if (pad.corners) {
		return { shape: 'polygon', points: pad.corners.map(corner => ({ x: corner[0], y: corner[1] })) };
	}
	const { size, rotate } = upright(pad);
	const place = { x: pad.at[0], y: pad.at[1] };
	const round = Math.min(pad.round, size[0] / 2, size[1] / 2);
	if (!none(round) && none(round * 2 - Math.min(size[0], size[1]))) {
		if (none(size[0] - size[1])) {
			return { shape: 'circle', ...place, radius: round };
		}
		return rotate === 0
			? { shape: 'pill', ...place, width: size[0], height: size[1], radius: round }
			: { shape: 'rotated_pill', ...place, width: size[0], height: size[1], radius: round, ccw_rotation: rotate };
	}
	const corners = none(round) ? {} : { corner_radius: round };
	return rotate === 0
		? { shape: 'rect', ...place, width: size[0], height: size[1], ...corners }
		: { shape: 'rotated_rect', ...place, width: size[0], height: size[1], ccw_rotation: rotate, ...corners };
}

/** The shape of a pad with a hole, as the fields of a `pcb_plated_hole`. */
function drilledShape(pad: IBaseHalfBoardPad): Element {
	const { size, drill, rotate } = upright(pad);
	const place = { x: pad.at[0], y: pad.at[1] };
	const hole = drill!;
	const roundHole = none(hole[0] - hole[1]);
	const round = Math.min(pad.round, size[0] / 2, size[1] / 2);
	if (!none(round) && none(round * 2 - Math.min(size[0], size[1]))) {
		if (roundHole && none(size[0] - size[1])) {
			return { shape: 'circle', ...place, outer_diameter: size[0], hole_diameter: hole[0] };
		}
		return { shape: 'pill', ...place, outer_width: size[0], outer_height: size[1], hole_width: hole[0], hole_height: hole[1], ccw_rotation: rotate };
	}
	const pad_ = { rect_pad_width: size[0], rect_pad_height: size[1], rect_border_radius: round, rect_ccw_rotation: rotate, hole_offset_x: 0, hole_offset_y: 0, pad_shape: 'rect' };
	return roundHole
		? { shape: 'circular_hole_with_rect_pad', ...place, hole_shape: 'circle', hole_diameter: hole[0], ...pad_ }
		: { shape: rotate === 0 ? 'pill_hole_with_rect_pad' : 'rotated_pill_hole_with_rect_pad', ...place, hole_shape: 'pill', hole_width: hole[0], hole_height: hole[1], hole_ccw_rotation: rotate, ...pad_ };
}

function circuitJson(layout: IBaseHalfBoardLayout, copper: IBaseHalfBoardCopper): AnyCircuitElement[] {
	const elements: Element[] = [];
	const xs = layout.outline.map(point => point[0]), ys = layout.outline.map(point => point[1]);
	const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
	elements.push({
		type: 'pcb_board', pcb_board_id: 'pcb_board_0', center: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 }, width: maxX - minX, height: maxY - minY,
		thickness: layout.thickness, num_layers: 2, material: 'fr4', outline: layout.outline.map(point => ({ x: point[0], y: point[1] }))
	});
	layout.parts.forEach((part, partIndex) => {
		const component = `pcb_component_${partIndex}`;
		const bodyX = part.body.map(corner => corner[0]), bodyY = part.body.map(corner => corner[1]);
		elements.push({
			type: 'pcb_component', pcb_component_id: component, source_component_id: `source_component_${partIndex}`, center: { x: part.at[0], y: part.at[1] }, layer: part.side, rotation: part.rotate,
			width: Math.max(...bodyX) - Math.min(...bodyX), height: Math.max(...bodyY) - Math.min(...bodyY)
		});
		for (const index of part.pads) {
			const pad = layout.pads[index];
			if (pad.drill) {
				elements.push({ type: 'pcb_plated_hole', pcb_plated_hole_id: `pcb_plated_hole_${index}`, pcb_component_id: component, pcb_port_id: `pcb_port_${index}`, layers: ['top', 'bottom'], port_hints: [pad.pin], ...drilledShape(pad) });
			} else {
				const shape = surfaceShape(pad);
				elements.push({ type: 'pcb_smtpad', pcb_smtpad_id: `pcb_smtpad_${index}`, pcb_component_id: component, pcb_port_id: `pcb_port_${index}`, layer: pad.sides[0], port_hints: [pad.pin], ...shape });
				// The library writes paste only where it is asked for: on every pad that a part is soldered to from above.
				// A part that is not placed gets none (Boards, "The board file", `place`).
				if (!part.placed) {
					continue;
				}
				elements.push({ type: 'pcb_solder_paste', pcb_solder_paste_id: `pcb_solder_paste_${index}`, pcb_component_id: component, pcb_smtpad_id: `pcb_smtpad_${index}`, layer: pad.sides[0], ...shape });
			}
		}
		part.lines.forEach((line, lineIndex) => {
			elements.push({ type: 'pcb_silkscreen_path', pcb_silkscreen_path_id: `pcb_silkscreen_path_${partIndex}_${lineIndex}`, pcb_component_id: component, layer: part.side, route: line.points.map(point => ({ x: point[0], y: point[1] })), stroke_width: line.width });
		});
	});
	layout.holes.forEach((hole, index) => {
		elements.push({ type: 'pcb_hole', pcb_hole_id: `pcb_hole_${index}`, hole_shape: 'circle', hole_diameter: hole.diameter, x: hole.at[0], y: hole.at[1] });
	});
	let traceCount = 0, viaCount = 0;
	for (const net of copper.nets) {
		for (const trace of net.traces) {
			elements.push({ type: 'pcb_trace', pcb_trace_id: `pcb_trace_${traceCount++}`, route: trace.points.map(point => ({ route_type: 'wire', x: point[0], y: point[1], width: trace.width, layer: trace.side })) });
		}
		for (const via of net.vias) {
			elements.push({ type: 'pcb_via', pcb_via_id: `pcb_via_${viaCount++}`, x: via.at[0], y: via.at[1], outer_diameter: via.pad, hole_diameter: via.drill, layers: ['top', 'bottom'], from_layer: 'top', to_layer: 'bottom' });
		}
	}
	elements.push(...pourElements(copper));
	return elements as unknown as AnyCircuitElement[];
}

/**
 * The copper of the pours (Boards, "Pours"): each island a region with its
 * holes, under the mask. The library draws the holes of a region by clearing
 * what was drawn on the layer before it, and draws the pours before the rest
 * of the copper; so on each side the islands are drawn from those that lie
 * in no hole of another to those that lie deepest, and no island clears one
 * drawn before it.
 */
function pourElements(copper: IBaseHalfBoardCopper): Element[] {
	const elements: Element[] = [];
	for (const side of ['top', 'bottom'] as const) {
		const islands = (copper.pours ?? []).filter(pour => pour.side === side).flatMap(pour => pour.islands.map(island => ({ pour, island })));
		const depths = baseHalfBoardPolygonDepths(islands.map(one => one.island));
		const ring = (points: readonly BaseHalfBoardVec2[]) => ({ vertices: points.map(point => ({ x: point[0], y: point[1] })) });
		islands
			.map((one, index) => ({ ...one, index, depth: depths[index] }))
			.sort((a, b) => a.depth - b.depth || a.index - b.index)
			.forEach(({ pour, island, index }) => {
				elements.push({
					type: 'pcb_copper_pour', pcb_copper_pour_id: `pcb_copper_pour_${side}_${index}`, layer: side, source_net_id: `source_net_${pour.net}`, covered_with_solder_mask: true,
					shape: 'brep', brep_shape: { outer_ring: ring(island[0]), inner_rings: island.slice(1).map(ring) }
				});
			});
	}
	return elements;
}

/**
 * Whether a command of the library writes the time into a file. The files
 * are written without it, so that the same board gives the same files.
 */
function tellsTime(command: Element): boolean {
	const text = (key: string) => typeof command[key] === 'string' ? command[key] as string : '';
	return text('attribute_name').endsWith('CreationDate') || /\bdate \d{4}-\d{2}-\d{2}T/.test(text('comment')) || /\bdate \d{4}-\d{2}-\d{2}T/.test(text('text'));
}

/** The Gerber file of each layer and the drill files, by name, in the order of their names. */
export function fabricationFiles(layout: IBaseHalfBoardLayout, copper: IBaseHalfBoardCopper): IBaseHalfBoardFile[] {
	const elements = circuitJson(layout, copper);
	const files: IBaseHalfBoardFile[] = [];
	const layers = convertCircuitJsonToGerberCommands(elements) as unknown as Record<string, Element[]>;
	const timeless = Object.fromEntries(Object.entries(layers).map(([name, commands]) => [name, commands.filter(command => !tellsTime(command))]));
	for (const [name, text] of Object.entries(stringifyGerberCommandLayers(timeless as unknown as Parameters<typeof stringifyGerberCommandLayers>[0]))) {
		files.push({ name: `${name}.gbr`, text: `${text}\n` });
	}
	const drills = convertCircuitJsonToExcellonDrillCommandLayers({ circuitJson: elements }) as unknown as Record<string, Element[]>;
	for (const [name, commands] of Object.entries(drills)) {
		files.push({ name, text: `${stringifyExcellonDrill(commands.filter(command => !tellsTime(command)) as unknown as Parameters<typeof stringifyExcellonDrill>[0])}\n` });
	}
	return files.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
}
