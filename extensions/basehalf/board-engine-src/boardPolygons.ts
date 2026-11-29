/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The operations on polygons that pours are made with (Boards, "Pours"): the
// library `polygon-clipping` unites, subtracts, and intersects regions. Every
// point is put on a grid of 2^-20 mm before each operation, which a binary
// number holds exactly: without it the library failed with its known errors
// on pours where pieces of copper nearly meet. Where an operation fails all
// the same, it is done again on a coarser grid.

import polygonClipping from 'polygon-clipping';
import type { BaseHalfBoardRegion, IBaseHalfBoardPolygonOperations } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardPolygons.js';

/** The grids, as points to a millimetre: 2^20, then 2^16 and 2^12 for an operation that failed on the one before. */
const GRIDS = [2 ** 20, 2 ** 16, 2 ** 12];

type Geometry = Parameters<typeof polygonClipping.union>[0];

/** A region with every point on a grid, as the library takes it. */
function onGrid(region: BaseHalfBoardRegion, grid: number): Geometry {
	return region.map(polygon => polygon.map(ring => ring.map(point => [Math.round(point[0] * grid) / grid, Math.round(point[1] * grid) / grid] as [number, number])));
}

/** The library's answer as a region: its rings without the first point given again at the end. */
function fromLibrary(result: ReturnType<typeof polygonClipping.union>): BaseHalfBoardRegion {
	return result.map(polygon => polygon.map(ring => {
		const first = ring[0], last = ring[ring.length - 1];
		const open = ring.length > 1 && first[0] === last[0] && first[1] === last[1] ? ring.slice(0, -1) : ring;
		return open.map(point => [point[0], point[1]] as const);
	}));
}

/** An operation on the grids in turn, until one gives an answer: the error of the last is thrown when none does. */
function operate(run: (geometries: Geometry[]) => ReturnType<typeof polygonClipping.union>, regions: readonly BaseHalfBoardRegion[]): BaseHalfBoardRegion {
	let failure: unknown;
	for (const grid of GRIDS) {
		try {
			return fromLibrary(run(regions.map(region => onGrid(region, grid))));
		} catch (error) {
			failure = error;
		}
	}
	throw new Error(`The copper of a pour could not be worked out: ${failure instanceof Error ? failure.message : String(failure)}`);
}

export const boardPolygons: IBaseHalfBoardPolygonOperations = {
	union: (...regions) => regions.length === 0 ? [] : operate(([first, ...rest]) => polygonClipping.union(first, ...rest), regions),
	difference: (subject, ...clips) => subject.length === 0 ? [] : clips.length === 0 ? subject : operate(([first, ...rest]) => polygonClipping.difference(first, ...rest), [subject, ...clips]),
	intersection: (...regions) => regions.some(region => region.length === 0) ? [] : operate(([first, ...rest]) => polygonClipping.intersection(first, ...rest), regions)
};
