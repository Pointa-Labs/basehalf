/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';
import { BaseHalfWorldVec3, IBaseHalfWorldFileError } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { IBaseHalfWorldStepResult } from '../../../../platform/basehalfWorlds/common/basehalfWorldBuilder.js';
import { IBaseHalfAgentSelectionWorld } from '../../agentArea/common/basehalfAgentSelection.js';

/**
 * What the world view holds of a built world besides its look
 * (docs/specs/worlds.md, "The world view"): what is selected in it, what of
 * that agents see, and what did not build. All of it is told by names, which
 * a build keeps where the places of faces change.
 */

/** A built object as the view reads it. */
export interface IBaseHalfWorldViewObject {
	readonly name: string;
	/** The name of each face of its body, by the face's place. */
	readonly faces: readonly string[];
	readonly steps: readonly IBaseHalfWorldStepResult[];
	/** Whether its body is one closed solid; nothing while it has no body. */
	readonly closed: boolean | undefined;
}

/** What is selected in a world: an object, or a face of an object. Nothing selected is the world itself. */
export interface IBaseHalfWorldSelection {
	readonly object: string;
	readonly face?: {
		/** The face's whole name, such as `hollow.inside.body.-z`. */
		readonly name: string;
		/** Where the click hit, in millimetres. */
		readonly point: BaseHalfWorldVec3;
	};
}

/** The step that made a face: the face's name before its first dot, with the number of a copy kept, as `post#2`. */
export function baseHalfWorldStepOfFace(face: string): string {
	const dot = face.indexOf('.');
	return dot < 0 ? face : face.slice(0, dot);
}

/**
 * What a click that met a body selects: the face that was met and its
 * object. `body` and `face` are places in the list of objects and in the
 * object's faces.
 */
export function baseHalfWorldSelectionAt(objects: readonly IBaseHalfWorldViewObject[], hit: { readonly body: number; readonly face: number; readonly point: BaseHalfWorldVec3 }): IBaseHalfWorldSelection | undefined {
	const object = objects[hit.body];
	if (!object) {
		return undefined;
	}
	const name = object.faces[hit.face];
	return name === undefined ? { object: object.name } : { object: object.name, face: { name, point: hit.point } };
}

/**
 * The selection after the world was built again: a face stays selected while
 * a face of its name is left on its object, and an object while the world
 * has it. Otherwise nothing is selected.
 */
export function keepBaseHalfWorldSelection(selection: IBaseHalfWorldSelection | undefined, objects: readonly IBaseHalfWorldViewObject[]): IBaseHalfWorldSelection | undefined {
	const object = selection && objects.find(candidate => candidate.name === selection.object);
	if (!selection || !object) {
		return undefined;
	}
	return selection.face && !object.faces.includes(selection.face.name) ? undefined : selection;
}

/**
 * The faces a selection tints, as the place of its object in the list and
 * the places of the faces: every face of the selected name, since a face
 * that a later step cut into pieces keeps its name on each. For a selected
 * object, `faces` is nothing: the whole body is meant.
 */
export function baseHalfWorldSelectedFaces(selection: IBaseHalfWorldSelection | undefined, objects: readonly IBaseHalfWorldViewObject[]): { readonly body: number; readonly faces: readonly number[] | undefined } | undefined {
	if (!selection) {
		return undefined;
	}
	const body = objects.findIndex(candidate => candidate.name === selection.object);
	if (body < 0) {
		return undefined;
	}
	const face = selection.face;
	if (!face) {
		return { body, faces: undefined };
	}
	const faces: number[] = [];
	objects[body].faces.forEach((name, index) => {
		if (name === face.name) {
			faces.push(index);
		}
	});
	return { body, faces };
}

/**
 * What agents see of a world in its view (the selection agents can see): the
 * world by its path, and the object, the step, the face, and the point of
 * what is selected in it.
 */
export function baseHalfWorldSelectionForAgents(path: string, selection: IBaseHalfWorldSelection | undefined): IBaseHalfAgentSelectionWorld {
	if (!selection) {
		return { path, world: {} };
	}
	if (!selection.face) {
		return { path, world: { object: selection.object } };
	}
	return { path, world: { object: selection.object, step: baseHalfWorldStepOfFace(selection.face.name), face: selection.face.name, point: selection.face.point } };
}

/** What did not build of an object, as one line of the strip at the top of the view. */
export interface IBaseHalfWorldProblem {
	readonly object: string;
	readonly text: string;
}

/** One line for each step that failed, as `shell: feet: <error>`, and one for each body that is not one closed solid. */
export function baseHalfWorldProblems(objects: readonly IBaseHalfWorldViewObject[]): IBaseHalfWorldProblem[] {
	const problems: IBaseHalfWorldProblem[] = [];
	for (const object of objects) {
		for (const step of object.steps) {
			if (step.state === 'failed') {
				problems.push({ object: object.name, text: `${object.name}: ${step.name}: ${step.error ?? localize('basehalf.world.stepFailed', "The step did not build.")}` });
			}
		}
		if (object.closed === false) {
			problems.push({ object: object.name, text: `${object.name}: ${localize('basehalf.world.notClosed', "The body is not one closed solid.")}` });
		}
	}
	return problems;
}

/** An error of the file as one line: where it is, on which line, and what is wrong. */
export function baseHalfWorldFileErrorLine(error: IBaseHalfWorldFileError): { readonly place: string; readonly message: string } {
	const line = localize('basehalf.world.errorLine', "line {0}", error.line);
	return { place: error.path ? `${error.path}, ${line}` : line, message: error.message };
}
