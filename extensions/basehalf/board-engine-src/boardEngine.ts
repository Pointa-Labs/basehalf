/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The one module of BaseHalf that the libraries of the board engine are
// reached through (Boards, "The engine and what ships"): footprints by name,
// the copper of a board that is laid out, the files a factory takes, and the
// operations on polygons that pours are made with. It
// is built into one file that runs in Node and in a worker of a window alike,
// and that asks no network.

import type { IBaseHalfBoardEngine } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardEngine.js';
import { fabricationFiles } from './boardFabrication.js';
import { makeChip } from './boardChip.js';
import { footprintList, footprintOfName, namedFootprint } from './boardFootprints.js';
import { boardPolygons } from './boardPolygons.js';
import { routeBoard } from './boardRouting.js';

export const boardEngine: IBaseHalfBoardEngine = {
	footprint: footprintOfName,
	namedFootprint,
	chip: makeChip,
	footprints: footprintList,
	route: routeBoard,
	fabricate: fabricationFiles,
	polygons: boardPolygons
};
