/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { Node, parseTree } from '../../../base/common/json.js';
import { BASEHALF_BOARD_CHIPS } from './basehalfBoardCircuit.js';

/**
 * The files a run of a board takes beside its file, as the text of the board
 * file names them, read without the library of footprints
 * (docs/specs/world-running.md, "A run in the world view"). The window has
 * the boards of a world as text: it reads these files for a run, and the
 * worker reads the board itself, which says what is wrong with it. A board
 * is run with one microcontroller, so the first part whose model is one is
 * it.
 */

export interface IBaseHalfBoardRunNames {
	/**
	 * The microcontroller, with the firmware file its model names, a path from the board file's folder, and the file its
	 * EEPROM is written from where it names one (D212): nothing for a board without one.
	 */
	readonly chip?: { readonly part: string; readonly firmware: string | undefined; readonly eeprom?: string };
	/** The netlist file of each logic part, each once, in the order of the file. */
	readonly netlists: readonly string[];
}

function propertyOf(node: Node, name: string): Node | undefined {
	return node.children?.find(property => property.children?.[0]?.value === name)?.children?.[1];
}

/** The microcontroller and the netlists a board file's text names. A text that is no board names none. */
export function baseHalfBoardRunNames(text: string): IBaseHalfBoardRunNames {
	const root = parseTree(text, [], { allowTrailingComma: true, allowEmptyContent: false }) as Node | undefined;
	const parts = root?.type === 'object' ? propertyOf(root, 'parts') : undefined;
	let chip: IBaseHalfBoardRunNames['chip'];
	const netlists: string[] = [];
	for (const part of parts?.type === 'array' ? parts.children ?? [] : []) {
		const name = part.type === 'object' ? propertyOf(part, 'name')?.value : undefined;
		const model = part.type === 'object' ? propertyOf(part, 'model') : undefined;
		const is = model?.type === 'object' ? propertyOf(model, 'is')?.value : model?.value;
		if (typeof name !== 'string' || typeof is !== 'string') {
			continue;
		}
		if (!chip && (BASEHALF_BOARD_CHIPS as readonly string[]).includes(is)) {
			const firmware = model?.type === 'object' ? propertyOf(model, 'firmware')?.value : undefined;
			const eeprom = model?.type === 'object' ? propertyOf(model, 'eeprom')?.value : undefined;
			chip = { part: name, firmware: typeof firmware === 'string' ? firmware : undefined, ...typeof eeprom === 'string' ? { eeprom } : {} };
		} else if (is === 'logic' && model?.type === 'object') {
			const netlist = propertyOf(model, 'netlist')?.value;
			if (typeof netlist === 'string' && !netlists.includes(netlist)) {
				netlists.push(netlist);
			}
		}
	}
	return { ...(chip ? { chip } : {}), netlists };
}
