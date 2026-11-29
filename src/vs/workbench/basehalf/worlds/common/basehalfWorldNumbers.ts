/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { Node, parseTree } from '../../../../base/common/json.js';
import { localize } from '../../../../nls.js';
import { baseHalfWorldEditable, IBaseHalfWorldEditable, IBaseHalfWorldEditField, IBaseHalfWorldEditRow } from '../../../../platform/basehalfWorlds/common/basehalfWorldEdits.js';
import { IBaseHalfWorldSharedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldShared.js';
import { baseHalfWorldStepOfFace, IBaseHalfWorldSelection } from './basehalfWorldViewState.js';

/**
 * What the panel of numbers of the world view shows (docs/specs/worlds.md,
 * "Changing a world by hand"): the parameters the world takes from the
 * files it shares sizes with, the world's own parameters, where the selected
 * object stands, and the numbers of the step that made the selected face.
 * All of it is read from the text of the files, so the panel shows what the
 * files have and nothing else.
 */

/**
 * The file a number is in: the world's own, the file of the part the
 * selected object is taken from, or a file the world shares sizes with.
 */
export type BaseHalfWorldNumbersFile = 'world' | 'part' | 'shared';

export interface IBaseHalfWorldNumbersField extends IBaseHalfWorldEditField {
	readonly file: BaseHalfWorldNumbersFile;
	/** For a shared parameter: the file it is written in, as the reader of the world names it, by its path from the folder of the world file. */
	readonly sharedFile?: string;
	/** What the field is called for one who does not see where it stands: `post radius`, `lid at z`. */
	readonly label: string;
	/** The name of the step of undo that a change of the field is: `Change wall`. */
	readonly change: string;
}

export interface IBaseHalfWorldNumbersRow {
	/** The name of the field in the file, or of one of its lists. */
	readonly name: string;
	readonly fields: readonly IBaseHalfWorldNumbersField[];
	/** For a parameter of the world's own file that is a joint: its name, whose slider stands under the row (docs/specs/worlds.md, "Joints in the view"). */
	readonly joint?: string;
}

export interface IBaseHalfWorldNumbersSection {
	/** What tells the section from the others while the panel is shown. */
	readonly id: string;
	readonly heading: string;
	/** What a step does, said after its name. */
	readonly detail?: string;
	/** The file a step of a part is in, or the file shared parameters are in, said above the heading: a path from the workspace folder. */
	readonly from?: string;
	/** Whether the rows are three numbers along `x`, `y`, and `z`, which the panel says over them. */
	readonly axes: boolean;
	readonly rows: readonly IBaseHalfWorldNumbersRow[];
}

/** The file a selected object is taken from, as it was read. */
export interface IBaseHalfWorldNumbersPart {
	/** What can be changed in that file; nothing while it cannot be read. */
	readonly editable: IBaseHalfWorldEditable | undefined;
	/** The name of the object there whose steps made the body. */
	readonly object: string;
	/** The file, from the workspace folder with forward slashes. */
	readonly path: string;
}

/**
 * A file the world takes parameters from (docs/specs/worlds.md, "Sizes that
 * files share"), as it was read with the world.
 */
export interface IBaseHalfWorldNumbersShared {
	/** The file as the reader of the world names the file a shared parameter is written in: by its path from the folder of the world file. */
	readonly file: string;
	/** The file, from the workspace folder with forward slashes. */
	readonly path: string;
	/** The parameters the world takes from the file, a row of one number each, in the order of the file. */
	readonly parameters: readonly IBaseHalfWorldEditRow[];
}

const AXES = ['x', 'y', 'z'];

/**
 * The files a world takes parameters from, in the order the world has their
 * parameters, each with those parameters as its text writes them.
 * `sharedParameters` says which file each shared parameter is written in,
 * as the reader of the world found it; `shared` holds the texts the world
 * was read with; `pathOf` gives a file's path from the workspace folder.
 * `named` is the names the world's own text names: with it, only the
 * shared parameters the world itself names are given, since a file of
 * sizes may hold many that are another part's. A shared file that gives
 * the world none is left out.
 */
export function baseHalfWorldSharedNumbers(sharedParameters: ReadonlyMap<string, string> | undefined, shared: IBaseHalfWorldSharedFiles | undefined, pathOf: (file: string) => string, named?: ReadonlySet<string>): IBaseHalfWorldNumbersShared[] {
	if (!sharedParameters || !shared) {
		return [];
	}
	const files = [...new Set(sharedParameters.values())];
	return files.flatMap(file => {
		const text = shared.texts.get(file);
		const parameters = (text === undefined ? undefined : baseHalfWorldEditable(text))?.parameters.filter(row => sharedParameters.get(row.name) === file && (!named || named.has(row.name))) ?? [];
		return parameters.length > 0 ? [{ file, path: pathOf(file), parameters }] : [];
	});
}

/**
 * The names a world file's text names where it writes values: every word
 * of its texts that could be a parameter's name. The files it shares are
 * no values of it.
 */
export function baseHalfWorldNamesIn(text: string): Set<string> {
	const names = new Set<string>();
	const root = parseTree(text, [], { allowTrailingComma: true, allowEmptyContent: false }) as Node | undefined;
	const visit = (node: Node | undefined, key: string | undefined) => {
		if (!node || key === 'shared') {
			return;
		}
		if (node.type === 'string') {
			for (const word of String(node.value).match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? []) {
				names.add(word);
			}
		} else if (node.type === 'property') {
			visit(node.children?.[1], String(node.children?.[0]?.value));
		} else {
			for (const child of node.children ?? []) {
				visit(child, undefined);
			}
		}
	};
	visit(root, undefined);
	return names;
}

/** The step that made a face, without the number of a copy: the step of `post#2.side` is `post`, the step of the copies. */
export function baseHalfWorldStepNameOfFace(face: string): string {
	const step = baseHalfWorldStepOfFace(face);
	const copy = step.indexOf('#');
	return copy < 0 ? step : step.slice(0, copy);
}

function fields(row: IBaseHalfWorldEditRow, file: BaseHalfWorldNumbersFile, owner: string, change: string, axes: boolean, sharedFile?: string): IBaseHalfWorldNumbersField[] {
	return row.fields.map((field, index) => ({
		...field,
		file,
		...(sharedFile !== undefined ? { sharedFile } : {}),
		label: row.fields.length === 1 ? `${owner} ${row.name}`.trim() : `${owner} ${row.name} ${axes ? AXES[index] : index + 1}`.trim(),
		change
	}));
}

/**
 * The sections of the panel, from the top: the parameters the world takes
 * from shared files, those of one file together under that file; the
 * parameters of the world; while an object is selected, where it stands;
 * while a face is selected, the step that made it, which for an object
 * taken from another file is a step of that file. `joints` names the
 * parameters of the world's own file that are joints: their rows say so.
 */
export function baseHalfWorldNumbers(world: IBaseHalfWorldEditable | undefined, selection: IBaseHalfWorldSelection | undefined, part?: IBaseHalfWorldNumbersPart, shared: readonly IBaseHalfWorldNumbersShared[] = [], joints: ReadonlySet<string> = new Set()): IBaseHalfWorldNumbersSection[] {
	if (!world) {
		return [];
	}
	const sections: IBaseHalfWorldNumbersSection[] = [];
	const parameters = localize('basehalf.world.numbers.parameters', "Parameters");
	// The step of undo of a changed parameter, of the world's own file or of a shared one.
	const changeParameter = (name: string) => localize('basehalf.world.numbers.changeParameter', "Change {0}", name);
	for (const file of shared) {
		sections.push({
			id: `shared:${file.file}`,
			heading: parameters,
			from: file.path,
			axes: false,
			// A change there is a change of that file: the field knows which.
			rows: file.parameters.map(row => ({ name: row.name, fields: fields(row, 'shared', file.path, changeParameter(row.name), false, file.file) }))
		});
	}
	if (world.parameters.length > 0) {
		sections.push({
			id: 'parameters',
			heading: parameters,
			axes: false,
			rows: world.parameters.map(row => ({ name: row.name, fields: fields(row, 'world', '', changeParameter(row.name), false), ...(joints.has(row.name) ? { joint: row.name } : {}) }))
		});
	}
	const object = selection ? world.objects.find(candidate => candidate.name === selection.object) : undefined;
	if (!selection || !object) {
		return sections;
	}
	sections.push({
		id: `object:${object.name}`,
		heading: object.name,
		axes: true,
		rows: object.stands.map(row => ({
			name: row.name,
			fields: fields(row, 'world', object.name, row.name === 'at' ? localize('basehalf.world.numbers.move', "Move {0}", object.name) : localize('basehalf.world.numbers.turn', "Turn {0}", object.name), true)
		}))
	});
	if (!selection.face) {
		return sections;
	}
	const stepName = baseHalfWorldStepNameOfFace(selection.face.name);
	// The steps of an object taken from another file are in that file.
	const taken = object.file !== undefined;
	const steps = taken ? part?.editable?.objects.find(candidate => candidate.name === part.object)?.steps : object.steps;
	const step = steps?.find(candidate => candidate.name === stepName);
	if (step) {
		sections.push({
			id: `step:${object.name}:${step.name}`,
			heading: step.name,
			detail: step.do,
			...(taken && part ? { from: part.path } : {}),
			axes: false,
			rows: step.rows.map(row => ({
				name: row.name,
				fields: fields(row, taken ? 'part' : 'world', step.name, localize('basehalf.world.numbers.changeStep', "Change {0} of {1}", row.name, step.name), false)
			}))
		});
	}
	return sections;
}
