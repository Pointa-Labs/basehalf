/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfBoardFootprint, IBaseHalfBoardFootprintPad } from '../../common/basehalfBoardFormat.js';

/**
 * A library of three footprints written by hand, for the tests that run
 * without the engine's libraries: a chip of two pads, a regulator of four,
 * and a header of two pins with holes.
 */
function pad(pin: string, x: number, y: number, width: number, height: number, drill?: number): IBaseHalfBoardFootprintPad {
	return { pin, at: [x, y], size: [width, height], round: drill ? Math.min(width, height) / 2 : 0, rotate: 0, drill: drill ? [drill, drill] : undefined, corners: undefined };
}

const FOOTPRINTS: Readonly<Record<string, readonly IBaseHalfBoardFootprintPad[]>> = {
	'0603': [pad('1', -0.825, 0, 0.8, 0.95), pad('2', 0.825, 0, 0.8, 0.95)],
	'sot223': [pad('1', -3.15, -2.3, 2, 1.5), pad('2', -3.15, 0, 2, 1.5), pad('3', -3.15, 2.3, 2, 1.5), pad('4', 3.15, 0, 2, 3.8)],
	'pinrow2': [pad('1', -1.27, 0, 1.5, 1.5, 1), pad('2', 1.27, 0, 1.5, 1.5, 1)]
};

export function testFootprints(name: string): IBaseHalfBoardFootprint | string {
	const pads = FOOTPRINTS[name];
	return pads ? { pads, holes: [], lines: [], body: undefined, overEdge: false } : `The library of footprints reads no footprint named "${name}".`;
}
