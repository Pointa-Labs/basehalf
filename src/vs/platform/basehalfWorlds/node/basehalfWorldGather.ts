/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { dirname, relative } from '../../../base/common/path.js';
import { baseHalfBoardNamedFiles } from '../../basehalfBoards/common/basehalfBoardPartFiles.js';
import { readBaseHalfBoardForWorld } from '../../basehalfBoards/common/basehalfBoardSolid.js';
import { BaseHalfBoardEngineMissingError, loadBaseHalfBoardEngine } from '../../basehalfBoards/node/basehalfBoardEngineLoader.js';
import { BaseHalfWorldBuilder } from '../common/basehalfWorldBuilder.js';
import { IBaseHalfWorldUsedFiles, baseHalfWorldUsedPath, gatherBaseHalfWorldFiles } from '../common/basehalfWorldFiles.js';
import { IBaseHalfWorld, IBaseHalfWorldFileError } from '../common/basehalfWorldFormat.js';
import { baseHalfWorldColor } from '../common/basehalfWorldMeshFiles.js';
import { IBaseHalfWorldPhysicsMesh } from '../common/basehalfWorldPhysics.js';
import { IBaseHalfWorldMesh, IBaseHalfWorldPictureBody, baseHalfWorldPictureBodies } from '../common/basehalfWorldPicture.js';
import { IBaseHalfWorldFaceName } from '../common/basehalfWorldFaceNames.js';
import { readBaseHalfWorld } from '../common/basehalfWorldReader.js';
import { baseHalfWorldParameterNames, baseHalfWorldSharedSet, gatherBaseHalfWorldShared } from '../common/basehalfWorldShared.js';
import { loadBaseHalfWorldKernel } from './basehalfWorldKernelLoader.js';

/**
 * The files a world uses, gathered for a build in a process without a window
 * (docs/specs/worlds.md, "The command for agents"): each world file from the
 * folder of the file that names it, and each board read with the library of
 * footprints, which the board engine has and which is loaded for the first
 * board a world names. A number set from outside for a size the world shares
 * is that size's number in each of them.
 */
export function gatherBaseHalfWorldUsedFiles(world: IBaseHalfWorld, file: string, readText: (path: string) => Promise<string | undefined>, set: ReadonlyMap<string, number> | undefined): Promise<IBaseHalfWorldUsedFiles> {
	const sharedSet = baseHalfWorldSharedSet(set, world.sharedParameters);
	return gatherBaseHalfWorldFiles(world, file.replace(/\\/g, '/'), async usedPath => {
		const usedText = await readText(usedPath);
		return usedText === undefined ? undefined : readBaseHalfWorld(usedText, { shared: { ...await gatherBaseHalfWorldShared(usedText, usedPath, readText), set: sharedSet } });
	}, async usedPath => {
		const board = await readText(usedPath);
		if (board === undefined) {
			return undefined;
		}
		try {
			const engine = await loadBaseHalfBoardEngine();
			// A board is read with the files it shares sizes with and the footprint files its parts name.
			return readBaseHalfBoardForWorld(board, name => engine.footprint(name), { ...await gatherBaseHalfWorldShared(board, usedPath, readText, baseHalfBoardNamedFiles(board)), set: sharedSet });
		} catch (error) {
			if (error instanceof BaseHalfBoardEngineMissingError) {
				return { problem: `cannot be read as a board: ${error.message}` };
			}
			throw error;
		}
	});
}

/** An object's mesh as it stands at the start of a run, with the first name of each of its faces, by which a display's face is found (D214). */
export interface IBaseHalfWorldFacedMesh {
	readonly mesh: IBaseHalfWorldMesh;
	readonly faces: readonly IBaseHalfWorldFaceName[];
}

/**
 * The triangles of each object's built solid where it stands at the start of
 * a run, in the world's millimetres (docs/specs/world-physics.md, "The shape
 * that touches"): the world is built with the kernel as `check` builds it.
 * An object that does not build has none. With them, the pairs of objects
 * whose solids share space there, as `check` finds them (D195); and where
 * `pictured`, what a picture of the run draws of each object, its triangles
 * with their edges and colours, as `picture` draws them (D195).
 */
export async function buildBaseHalfWorldMeshes(world: IBaseHalfWorld, file: string, readText: (path: string) => Promise<string | undefined>, set: ReadonlyMap<string, number> | undefined, pictured = false): Promise<{ readonly meshes: Map<string, IBaseHalfWorldPhysicsMesh>; readonly shared: readonly (readonly [string, string])[]; readonly bodies?: ReadonlyMap<string, readonly IBaseHalfWorldPictureBody[]>; readonly faced?: ReadonlyMap<string, IBaseHalfWorldFacedMesh> }> {
	const used = await gatherBaseHalfWorldUsedFiles(world, file, readText, set);
	const builder = new BaseHalfWorldBuilder(await loadBaseHalfWorldKernel());
	try {
		const build = builder.build(world, used);
		const meshes = new Map<string, IBaseHalfWorldPhysicsMesh>();
		const bodies = new Map<string, readonly IBaseHalfWorldPictureBody[]>();
		// The objects that show a display, with the name of each face, where a picture of the run puts the panel (D214).
		const faced = new Map<string, IBaseHalfWorldFacedMesh>();
		const showing = new Set((world.displays ?? []).map(display => display.object));
		for (const object of build.objects) {
			const mesh = object.body !== undefined ? builder.mesh(object) : undefined;
			if (mesh && mesh.triangles.length > 0) {
				// The solid itself, which a body weighs by (D220): a closed solid has a volume and a centre.
				const measure = object.bounds?.closed ? builder.measure(object) : undefined;
				meshes.set(object.name, { positions: mesh.positions, triangles: mesh.triangles, ...object.density !== undefined ? { density: object.density } : {}, ...measure && measure.volume > 0 ? { solid: { volume: measure.volume, centre: measure.centre } } : {} });
				if (pictured) {
					bodies.set(object.name, baseHalfWorldPictureBodies(mesh, baseHalfWorldColor(object.color), object.faceColors, baseHalfWorldColor));
					if (showing.has(object.name)) {
						faced.set(object.name, { mesh, faces: object.faces });
					}
				}
			}
		}
		// The objects whose solids share space, as `check` finds them, which the run's notes are held to (D195).
		const shared = builder.interferences(build).map(pair => [pair.a, pair.b] as const);
		return { meshes, shared, ...pictured ? { bodies, faced } : {} };
	} finally {
		builder.dispose();
	}
}

/**
 * The errors of a world file read with numbers set from outside
 * (docs/specs/worlds.md, "Sizes that files share", D214), with the words of
 * each `set` of a name the file does not have led to where the name is: a
 * board the world holds, a world file an object is taken from, or a file
 * one of those shares. `set` reaches the parameters of the file and of the
 * files it shares, so a size kept in a file a board shares is reached by
 * sharing that file from the world too.
 */
export async function baseHalfWorldSetErrorsLed(errors: readonly IBaseHalfWorldFileError[], text: string, file: string, readText: (path: string) => Promise<string | undefined>): Promise<readonly IBaseHalfWorldFileError[]> {
	if (!errors.some(error => error.path.startsWith('set.'))) {
		return errors;
	}
	const own = file.replace(/\\/g, '/');
	// The world as its file has it, without the numbers set from outside, for the files its objects name.
	const plain = readBaseHalfWorld(text, { shared: await gatherBaseHalfWorldShared(text, own, readText) });
	if (!plain.world) {
		return errors;
	}
	/** Each name of a parameter of a file the world uses, with the file that has it and the file of the world's object that leads to it. */
	const found = new Map<string, { readonly file: string; readonly by: string }>();
	for (const object of plain.world.objects) {
		const named = object.board ?? object.source?.file;
		if (named === undefined) {
			continue;
		}
		const path = baseHalfWorldUsedPath(own, named);
		const usedText = await readText(path);
		if (usedText === undefined) {
			continue;
		}
		for (const name of baseHalfWorldParameterNames(usedText)) {
			if (!found.has(name)) {
				found.set(name, { file: path, by: path });
			}
		}
		for (const [sharedPath, sharedText] of (await gatherBaseHalfWorldShared(usedText, path, readText)).texts) {
			for (const name of sharedText === undefined ? [] : baseHalfWorldParameterNames(sharedText)) {
				if (!found.has(name)) {
					found.set(name, { file: sharedPath, by: path });
				}
			}
		}
	}
	const short = (path: string) => path.split('/').pop()!;
	return errors.map(error => {
		const where = error.path.startsWith('set.') ? found.get(error.path.slice('set.'.length)) : undefined;
		if (!where) {
			return error;
		}
		const name = error.path.slice('set.'.length);
		const sharing = relative(dirname(own), where.file) || short(where.file);
		return {
			...error, message: where.file === where.by
				? `${error.message} "${name}" is a parameter of ${short(where.file)} itself, which "set" on ${short(own)} does not reach: keep it in a file that both share, as "shared": ["sizes.world.json"] in each, and "set" gives it its number in both.`
				: `${error.message} "${name}" is a parameter of ${short(where.file)}, which ${short(where.by)} shares: share it from ${short(own)} too, as "shared": ["${sharing}"], and "set" gives it its number in every file that shares it.`
		};
	});
}
