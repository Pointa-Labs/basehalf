/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardVec2 } from './basehalfBoardFormat.js';
import {
	BaseHalfBoardSchematicBox,
	baseHalfBoardSchematicBoxesMeet,
	baseHalfBoardSchematicShapeBox,
	IBaseHalfBoardSchematic
} from './basehalfBoardSchematic.js';

/**
 * What the layout of a schematic holds to (docs/specs/schematic.md, "What
 * the layout holds to"), checked from the schematic alone and apart from the
 * layout, so that a test does not take the layout's word for it: no two
 * symbols overlap, no wire runs through a symbol's body or a text, no label,
 * flag, tag, or text overlaps another, a symbol, or a wire not its own, wires
 * of two nets do not lie on each other, power and ground have no wire, and
 * every pin of a net is joined to its net by a wire, a flag, or a label.
 */

export interface IBaseHalfBoardSchematicFault {
	readonly kind: 'symbols overlap' | 'wire through' | 'texts overlap' | 'wires meet' | 'rail wired' | 'not joined';
	readonly message: string;
}

type Box = BaseHalfBoardSchematicBox;

/** A box made a little smaller, so that what touches at an edge does not count as overlapping. */
function inner(box: Box, by = 0.02): Box {
	return [box[0] + by, box[1] + by, box[2] - by, box[3] - by];
}

function segmentBox(from: BaseHalfBoardVec2, to: BaseHalfBoardVec2): Box {
	return [Math.min(from[0], to[0]), Math.min(from[1], to[1]), Math.max(from[0], to[0]), Math.max(from[1], to[1])];
}

/** Whether a piece of a wire crosses the inside of a box. */
function crosses(from: BaseHalfBoardVec2, to: BaseHalfBoardVec2, box: Box): boolean {
	const [x1, y1, x2, y2] = inner(box);
	if (x1 >= x2 || y1 >= y2) {
		return false;
	}
	const segment = segmentBox(from, to);
	return segment[0] < x2 && segment[2] > x1 && segment[1] < y2 && segment[3] > y1;
}

const key = (point: BaseHalfBoardVec2) => `${Math.round(point[0] * 1000)},${Math.round(point[1] * 1000)}`;

export function checkBaseHalfBoardSchematic(schematic: IBaseHalfBoardSchematic): IBaseHalfBoardSchematicFault[] {
	const faults: IBaseHalfBoardSchematicFault[] = [];
	const { symbols } = schematic;
	// No two symbols overlap.
	for (let i = 0; i < symbols.length; i++) {
		for (let j = i + 1; j < symbols.length; j++) {
			if (baseHalfBoardSchematicBoxesMeet(inner(symbols[i].place), inner(symbols[j].place))) {
				faults.push({ kind: 'symbols overlap', message: `${symbols[i].part} and ${symbols[j].part} overlap.` });
			}
		}
	}
	// The texts and the boxes of what is drawn over the sheet: each symbol's body and texts, and each label, flag, and tag.
	const texts: { readonly box: Box; readonly what: string; readonly of: string; readonly net?: string }[] = [];
	for (const symbol of symbols) {
		symbol.shapes.forEach((shape, index) => {
			if (shape.kind === 'text') {
				texts.push({ box: baseHalfBoardSchematicShapeBox(shape), what: `the text "${shape.text}" of ${symbol.part}`, of: `${symbol.part}#${index}` });
			}
		});
	}
	for (const label of schematic.labels) {
		texts.push({ box: label.box, what: `the label ${label.net} at ${label.at.join(', ')}`, of: `label ${label.net} ${key(label.at)}`, net: label.net });
	}
	for (const flag of schematic.flags) {
		texts.push({ box: flag.box, what: `the flag of ${flag.net} at ${flag.pin}`, of: `flag ${flag.pin} ${key(flag.at)}`, net: flag.net });
	}
	for (const tag of schematic.tags) {
		texts.push({ box: tag.box, what: `the tag of ${tag.net}`, of: `tag ${tag.net}`, net: tag.net });
	}
	for (let i = 0; i < texts.length; i++) {
		for (let j = i + 1; j < texts.length; j++) {
			if (baseHalfBoardSchematicBoxesMeet(inner(texts[i].box), inner(texts[j].box))) {
				faults.push({ kind: 'texts overlap', message: `${texts[i].what} and ${texts[j].what} overlap.` });
			}
		}
	}
	// Labels, flags, and tags stand clear of the bodies of symbols.
	for (const text of texts) {
		if (text.net === undefined) {
			continue;
		}
		for (const symbol of symbols) {
			if (baseHalfBoardSchematicBoxesMeet(inner(text.box), inner(symbol.body))) {
				faults.push({ kind: 'texts overlap', message: `${text.what} lies on the body of ${symbol.part}.` });
			}
		}
	}
	// No wire through a body or a text, nor through a label, a flag, or a tag of another net or of its own that it does not end at.
	const rails = new Set([...schematic.power, ...schematic.ground]);
	for (const wire of schematic.wires) {
		if (rails.has(wire.net)) {
			faults.push({ kind: 'rail wired', message: `The ${schematic.power.includes(wire.net) ? 'power' : 'ground'} net ${wire.net} has a wire.` });
		}
		for (let index = 1; index < wire.points.length; index++) {
			const [from, to] = [wire.points[index - 1], wire.points[index]];
			for (const symbol of symbols) {
				if (crosses(from, to, symbol.body)) {
					faults.push({ kind: 'wire through', message: `A wire of ${wire.net} runs through the body of ${symbol.part}.` });
				}
			}
			for (const text of texts) {
				if (crosses(from, to, text.box)) {
					faults.push({ kind: 'wire through', message: `A wire of ${wire.net} runs through ${text.what}.` });
				}
			}
		}
	}
	// Wires of two nets do not lie on each other, and an end of one does not touch the other.
	const pieces = schematic.wires.flatMap(wire => wire.points.slice(1).map((point, index) => ({ net: wire.net, from: wire.points[index], to: point })));
	for (let i = 0; i < pieces.length; i++) {
		for (let j = i + 1; j < pieces.length; j++) {
			const [a, b] = [pieces[i], pieces[j]];
			if (a.net === b.net) {
				continue;
			}
			const along = (p: typeof a, q: typeof a) => {
				const horizontal = p.from[1] === p.to[1] && q.from[1] === q.to[1] && p.from[1] === q.from[1];
				const vertical = p.from[0] === p.to[0] && q.from[0] === q.to[0] && p.from[0] === q.from[0];
				if (horizontal) {
					return Math.min(Math.max(p.from[0], p.to[0]), Math.max(q.from[0], q.to[0])) > Math.max(Math.min(p.from[0], p.to[0]), Math.min(q.from[0], q.to[0])) - 1e-9;
				}
				if (vertical) {
					return Math.min(Math.max(p.from[1], p.to[1]), Math.max(q.from[1], q.to[1])) > Math.max(Math.min(p.from[1], p.to[1]), Math.min(q.from[1], q.to[1])) - 1e-9;
				}
				return false;
			};
			const touches = (point: BaseHalfBoardVec2, q: typeof a) => {
				const box = segmentBox(q.from, q.to);
				return point[0] >= box[0] - 1e-9 && point[0] <= box[2] + 1e-9 && point[1] >= box[1] - 1e-9 && point[1] <= box[3] + 1e-9 && (q.from[0] === q.to[0] || q.from[1] === q.to[1]);
			};
			if (along(a, b) || touches(a.from, b) || touches(a.to, b) || touches(b.from, a) || touches(b.to, a)) {
				faults.push({ kind: 'wires meet', message: `Wires of ${a.net} and ${b.net} meet at ${a.from.join(', ')}.` });
			}
		}
	}
	// Every pin of a net is joined to it: a flag of a rail at its end; for a signal, each piece of the net that wires join
	// holds every pin of the net, or has a label of its name.
	const flagged = new Set(schematic.flags.map(flag => `${flag.pin}|${key(flag.at)}`));
	const pins = symbols.flatMap(symbol => symbol.pins.filter(pin => pin.net !== undefined && !pin.open).map(pin => ({ ...pin, part: symbol.part })));
	for (const pin of pins) {
		if (rails.has(pin.net!) && !flagged.has(`${pin.pin}|${key(pin.at)}`)) {
			faults.push({ kind: 'not joined', message: `${pin.pin} on ${pin.net} has no flag.` });
		}
	}
	const byNet = new Map<string, typeof pins>();
	for (const pin of pins) {
		if (!rails.has(pin.net!)) {
			byNet.set(pin.net!, [...byNet.get(pin.net!) ?? [], pin]);
		}
	}
	for (const [net, netPins] of byNet) {
		// The pieces: points joined by the net's wires, a pin's end, and a label's point.
		const parent = new Map<string, string>();
		const find = (at: string): string => {
			let root = at;
			while (parent.get(root) !== undefined && parent.get(root) !== root) {
				root = parent.get(root)!;
			}
			return root;
		};
		const join = (one: string, other: string) => {
			parent.set(one, parent.get(one) ?? one);
			parent.set(other, parent.get(other) ?? other);
			const [a, b] = [find(one), find(other)];
			if (a !== b) {
				parent.set(a, b);
			}
		};
		const points: BaseHalfBoardVec2[] = [];
		const wires = schematic.wires.filter(wire => wire.net === net);
		for (const wire of wires) {
			for (let index = 1; index < wire.points.length; index++) {
				join(key(wire.points[index - 1]), key(wire.points[index]));
			}
			points.push(...wire.points);
		}
		// A point that lies on a piece of a wire is joined to it.
		const ends = [...netPins.map(pin => pin.at), ...schematic.labels.filter(label => label.net === net).map(label => label.at)];
		for (const end of ends) {
			parent.set(key(end), parent.get(key(end)) ?? key(end));
			for (const wire of wires) {
				for (let index = 1; index < wire.points.length; index++) {
					const [a, b] = [wire.points[index - 1], wire.points[index]];
					const box = segmentBox(a, b);
					if (end[0] >= box[0] - 1e-9 && end[0] <= box[2] + 1e-9 && end[1] >= box[1] - 1e-9 && end[1] <= box[3] + 1e-9) {
						join(key(end), key(a));
					}
				}
			}
		}
		const labelled = new Set(schematic.labels.filter(label => label.net === net).map(label => find(key(label.at))));
		const groups = new Map<string, string[]>();
		for (const pin of netPins) {
			const root = find(key(pin.at));
			groups.set(root, [...groups.get(root) ?? [], pin.pin]);
		}
		if (groups.size > 1) {
			for (const [root, members] of groups) {
				if (!labelled.has(root)) {
					faults.push({ kind: 'not joined', message: `${members.join(', ')} of ${net} are joined to the rest of the net by no wire and no label.` });
				}
			}
		}
	}
	return faults;
}
