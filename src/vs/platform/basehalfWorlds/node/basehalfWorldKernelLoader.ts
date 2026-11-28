/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { promises as fs } from 'fs';
import { FileAccess } from '../../../base/common/network.js';
import { BaseHalfWorldKernelModule, instantiateBaseHalfWorldKernel } from '../common/basehalfWorldKernelModule.js';

/**
 * Loads the engine's WebAssembly module in a process without a window: the
 * command for agents and the tests (docs/specs/worlds.md, "The engine and
 * what ships"). The module is the file the script under
 * `build/basehalf/world-kernel/` wrote.
 */

/** Where the module is, from the root of the application. */
export const BASEHALF_WORLD_KERNEL_MODULE = 'vs/../../extensions/basehalf/world-kernel/basehalfWorldKernel.wasm';

let loading: Promise<BaseHalfWorldKernelModule> | undefined;

/** The engine's kernel. It is loaded once for the process. */
export function loadBaseHalfWorldKernel(): Promise<BaseHalfWorldKernelModule> {
	loading ??= fs.readFile(FileAccess.asFileUri(BASEHALF_WORLD_KERNEL_MODULE).fsPath).then(bytes => instantiateBaseHalfWorldKernel(bytes));
	return loading;
}
