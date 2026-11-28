/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';
import { IBaseHalfWorldEditable, IBaseHalfWorldEditField, IBaseHalfWorldEditRow } from '../../../../platform/basehalfWorlds/common/basehalfWorldEdits.js';
import { baseHalfWorldStepOfFace, IBaseHalfWorldSelection } from './basehalfWorldViewState.js';

/**
 * What the panel of numbers of the world view shows (docs/specs/worlds.md,
 * "Changing a world by hand"): the world's parameters, where the selected
 * object stands, and the numbers of the step that made the selected face.
 * All of it is read from the text of the files, so the panel shows what the
 * files have and nothing else.
 */

/** The file a number is in: the world's own, or the file of the part the selected object is taken from. */
export type BaseHalfWorldNumbersFile = 'world' | 'part';

export interface IBaseHalfWorldNumbersField extends IBaseHalfWorldEditField {
	readonly file: BaseHalfWorldNumbersFile;
	/** What the field is called for one who does not see where it stands: `post radius`, `lid at z`. */
	readonly label: string;
	/** The name of the step of undo that a change of the field is: `Change wall`. */
	readonly change: string;
}

export interface IBaseHalfWorldNumbersRow {
	/** The name of the field in the file, or of one of its lists. */
	readonly name: string;
	readonly fields: readonly IBaseHalfWorldNumbersField[];
}

export interface IBaseHalfWorldNumbersSection {
	/** What tells the section from the others while the panel is shown. */
	readonly id: string;
	readonly heading: string;
	/** What a step does, said after its name. */
	readonly detail?: string;
	/** The file a step of a part is in, said above the step: a path from the workspace folder. */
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

const AXES = ['x', 'y', 'z'];

/** The step that made a face, without the number of a copy: the step of `post#2.side` is `post`, the step of the copies. */
export function baseHalfWorldStepNameOfFace(face: string): string {
	const step = baseHalfWorldStepOfFace(face);
	const copy = step.indexOf('#');
	return copy < 0 ? step : step.slice(0, copy);
}

function fields(row: IBaseHalfWorldEditRow, file: BaseHalfWorldNumbersFile, owner: string, change: string, axes: boolean): IBaseHalfWorldNumbersField[] {
	return row.fields.map((field, index) => ({
		...field,
		file,
		label: row.fields.length === 1 ? `${owner} ${row.name}`.trim() : `${owner} ${row.name} ${axes ? AXES[index] : index + 1}`.trim(),
		change
	}));
}

/**
 * The sections of the panel, from the top: the parameters of the world;
 * while an object is selected, where it stands; while a face is selected,
 * the step that made it, which for an object taken from another file is a
 * step of that file.
 */
export function baseHalfWorldNumbers(world: IBaseHalfWorldEditable | undefined, selection: IBaseHalfWorldSelection | undefined, part?: IBaseHalfWorldNumbersPart): IBaseHalfWorldNumbersSection[] {
	if (!world) {
		return [];
	}
	const sections: IBaseHalfWorldNumbersSection[] = [];
	if (world.parameters.length > 0) {
		sections.push({
			id: 'parameters',
			heading: localize('basehalf.world.numbers.parameters', "Parameters"),
			axes: false,
			rows: world.parameters.map(row => ({ name: row.name, fields: fields(row, 'world', '', localize('basehalf.world.numbers.changeParameter', "Change {0}", row.name), false) }))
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
