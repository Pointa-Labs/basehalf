/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { baseHalfBoardFootprintFileNames } from '../../basehalfBoards/common/basehalfBoardKicadFootprint.js';
import { readBaseHalfBoardForWorld } from '../../basehalfBoards/common/basehalfBoardSolid.js';
import { BaseHalfBoardEngineMissingError, loadBaseHalfBoardEngine } from '../../basehalfBoards/node/basehalfBoardEngineLoader.js';
import { BaseHalfWorldBuilder } from '../common/basehalfWorldBuilder.js';
import { IBaseHalfWorldUsedFiles, gatherBaseHalfWorldFiles } from '../common/basehalfWorldFiles.js';
import { IBaseHalfWorld } from '../common/basehalfWorldFormat.js';
import { IBaseHalfWorldPhysicsMesh } from '../common/basehalfWorldPhysics.js';
import { readBaseHalfWorld } from '../common/basehalfWorldReader.js';
import { baseHalfWorldSharedSet, gatherBaseHalfWorldShared } from '../common/basehalfWorldShared.js';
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
			return readBaseHalfBoardForWorld(board, name => engine.footprint(name), { ...await gatherBaseHalfWorldShared(board, usedPath, readText, baseHalfBoardFootprintFileNames(board)), set: sharedSet });
		} catch (error) {
			if (error instanceof BaseHalfBoardEngineMissingError) {
				return { problem: `cannot be read as a board: ${error.message}` };
			}
			throw error;
		}
	});
}

/**
 * The triangles of each object's built solid where it stands at the start of
 * a run, in the world's millimetres (docs/specs/world-physics.md, "The shape
 * that touches"): the world is built with the kernel as `check` builds it.
 * An object that does not build has none.
 */
export async function buildBaseHalfWorldMeshes(world: IBaseHalfWorld, file: string, readText: (path: string) => Promise<string | undefined>, set: ReadonlyMap<string, number> | undefined): Promise<Map<string, IBaseHalfWorldPhysicsMesh>> {
	const used = await gatherBaseHalfWorldUsedFiles(world, file, readText, set);
	const builder = new BaseHalfWorldBuilder(await loadBaseHalfWorldKernel());
	try {
		const build = builder.build(world, used);
		const meshes = new Map<string, IBaseHalfWorldPhysicsMesh>();
		for (const object of build.objects) {
			const mesh = object.body !== undefined ? builder.mesh(object) : undefined;
			if (mesh && mesh.triangles.length > 0) {
				meshes.set(object.name, { positions: mesh.positions, triangles: mesh.triangles, ...object.density !== undefined ? { density: object.density } : {} });
			}
		}
		return meshes;
	} finally {
		builder.dispose();
	}
}
