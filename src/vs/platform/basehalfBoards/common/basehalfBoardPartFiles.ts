/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { Node, parseTree } from '../../../base/common/json.js';
import { baseHalfBoardFootprintFileNames } from './basehalfBoardKicadFootprint.js';

/**
 * A part file (docs/specs/board-running.md, "Part files", D196): one real
 * part's figures, written from its data sheet with the place of each, which a
 * part of a board names in its model as it names a footprint file. The engine
 * holds no catalogue of named parts: a specific part is the data its user or
 * an agent brings. The board reader reads and checks a part file
 * (basehalfBoardReader.ts); this module holds what both sides of the engine
 * share of it.
 */

/** The end of a part file's name, in lower case. */
export const BASEHALF_BOARD_PART_FILE_SUFFIX = '.part.json';

/** The version of the format of a part file that this engine reads. */
export const BASEHALF_BOARD_PART_FILE_VERSION = 1;

/** The models a part file may hold: those whose figures are a data sheet's, a part of registers by its register map among them (D207), and none that is a chip the engine executes or a display's controller. */
export const BASEHALF_BOARD_PART_FILE_KINDS: readonly string[] = ['regulator', 'diode', 'led', 'mosfet', 'bridge', 'stepper', 'servo', 'motor', 'sensor', 'potentiometer', 'thermistor', 'capacitor', 'inductor', 'i2c', 'spi'];

/** Whether a name is that of a part file. */
export function isBaseHalfBoardPartFileName(name: string): boolean {
	return name.length > BASEHALF_BOARD_PART_FILE_SUFFIX.length && name.toLowerCase().endsWith(BASEHALF_BOARD_PART_FILE_SUFFIX);
}

/**
 * Packages a data sheet and a footprint call by different names: each name,
 * as letters and digits in lower case, with the one it is taken as.
 */
const SAME_PACKAGES: ReadonlyMap<string, string> = new Map([
	['sot25', 'sot235'], ['sot753', 'sot235'], ['sc745', 'sot235'], ['dbv', 'sot235'],
	['to252', 'dpak'], ['to263', 'd2pak'], ['sot2233', 'sot223'], ['smddo214ab', 'smc'], ['do214ab', 'smc'], ['do214ac', 'sma'], ['do214aa', 'smb'],
	['do41', 'do41'], ['dip8', 'dip8'], ['pdip8', 'dip8'], ['to2203', 'to220'],
	// NXP's SO8, its SOT96-1, is the small outline of 8 leads and a body 3.9 mm wide (the LM75A's data sheet, Table 1): a SOIC-8.
	['so8', 'soic8']
]);

function packageKey(text: string): string {
	const plain = text.toLowerCase().replace(/[^a-z0-9]/g, '');
	for (const [name, same] of SAME_PACKAGES) {
		if (plain.startsWith(name)) {
			return same + plain.slice(name.length);
		}
	}
	return plain;
}

/**
 * Whether a part file's package is the package of a footprint, by the
 * footprint's name or the name of its file: the footprint's name, as letters
 * and digits in lower case, begins with the package's, after the names a
 * data sheet and a footprint give one package by are taken as one (a SOT25
 * is a SOT-23-5, a TO-252 a DPAK). A footprint file named
 * `SOT-223-3_TabPin2.kicad_mod` is of the package `SOT-223`.
 */
export function baseHalfBoardPackagesMatch(packageName: string, footprint: string): boolean {
	const file = footprint.split('/').pop()!.replace(/\.kicad_mod$/i, '');
	const want = packageKey(packageName);
	return want.length > 0 && packageKey(file).startsWith(want);
}

/**
 * The part files the parts of a board file name, as the file writes them,
 * each once: the `file` of a model. What is no board file names none; its
 * reader says what is wrong with it.
 */
export function baseHalfBoardPartFileNames(text: string): string[] {
	const root = parseTree(text, [], { allowTrailingComma: true, allowEmptyContent: false }) as Node | undefined;
	const parts = root?.type === 'object' ? propertyOf(root, 'parts') : undefined;
	const names: string[] = [];
	for (const part of parts?.type === 'array' ? parts.children ?? [] : []) {
		const model = part.type === 'object' ? propertyOf(part, 'model') : undefined;
		const file = model?.type === 'object' ? propertyOf(model, 'file')?.value : undefined;
		if (typeof file === 'string' && isBaseHalfBoardPartFileName(file) && !names.includes(file)) {
			names.push(file);
		}
	}
	return names;
}

/** The files a board file's parts name, each once: their footprint files, then their part files, which are read with the files it shares sizes with. */
export function baseHalfBoardNamedFiles(text: string): string[] {
	return [...baseHalfBoardFootprintFileNames(text), ...baseHalfBoardPartFileNames(text)];
}

function propertyOf(node: Node, name: string): Node | undefined {
	return node.children?.find(property => property.children?.[0]?.value === name)?.children?.[1];
}
