/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The router's solvers import one function of the package `graphics-debug`,
// for the pictures a developer of the router watches a solver with. The engine
// asks for no such picture, and the package comes with a user interface the
// engine has no use for, so the build puts this module in its place
// (esbuild.boardEngine.mts). A call would mean that the router draws a debug
// picture after all, which the engine must then hear of.

export function setStepOfAllObjects(): never {
	throw new Error('The board engine draws no debug pictures of the router.');
}
