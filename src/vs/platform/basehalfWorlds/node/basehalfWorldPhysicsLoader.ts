/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { promises as fs } from 'fs';
import { FileAccess } from '../../../base/common/network.js';
import { IBaseHalfWorldPhysicsEngine } from '../common/basehalfWorldPhysicsEngine.js';

/**
 * Loads the solver of a running world's physics in a process without a
 * window: the command for agents and the tests (docs/specs/world-physics.md,
 * "The engine and where it is"). It is the bundle that
 * `extensions/basehalf/esbuild.physicsEngine.mts` builds, Rapier within it.
 */

/** Where the bundle is, from the root of the application. */
export const BASEHALF_WORLD_PHYSICS_MODULE = 'vs/../../extensions/basehalf/physics-engine-out/physicsEngine.js';

/** The command that builds the bundle in a checkout of the source, where it is not kept. */
export const BASEHALF_WORLD_PHYSICS_BUILD = 'node extensions/basehalf/esbuild.physicsEngine.mts';

/** The bundle is not where it belongs, in words for the one who runs the command. */
export class BaseHalfWorldPhysicsMissingError extends Error { }

let loading: Promise<IBaseHalfWorldPhysicsEngine> | undefined;

/** The solver. It is loaded once for the process. */
export function loadBaseHalfWorldPhysics(): Promise<IBaseHalfWorldPhysicsEngine> {
	loading ??= (async () => {
		const file = FileAccess.asFileUri(BASEHALF_WORLD_PHYSICS_MODULE);
		try {
			await fs.access(file.fsPath);
		} catch {
			throw new BaseHalfWorldPhysicsMissingError(`The physics engine is not built: ${file.fsPath} is missing. In a checkout of the source, \`${BASEHALF_WORLD_PHYSICS_BUILD}\` builds it.`);
		}
		const module: { readonly physicsEngine: Promise<IBaseHalfWorldPhysicsEngine> } = await import(file.toString(true));
		return module.physicsEngine;
	})();
	// A load that failed is tried again by the one who asks next.
	loading.catch(() => loading = undefined);
	return loading;
}
