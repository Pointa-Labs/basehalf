/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The area two discs share, whose middles are `apart` from each other: the
 * closed form that the space two cylinders with parallel axes share is held
 * to, that area times the length they share (D178, D179).
 */
export function baseHalfWorldLensArea(apart: number, radius: number, otherRadius: number): number {
	const [e, r1, r2] = [Math.abs(apart), radius, otherRadius];
	if (e >= r1 + r2) {
		return 0;
	}
	if (e <= Math.abs(r1 - r2)) {
		return Math.PI * Math.min(r1, r2) ** 2;
	}
	return r1 * r1 * Math.acos((e * e + r1 * r1 - r2 * r2) / (2 * e * r1)) + r2 * r2 * Math.acos((e * e + r2 * r2 - r1 * r1) / (2 * e * r2))
		- Math.sqrt((-e + r1 + r2) * (e + r1 - r2) * (e - r1 + r2) * (e + r1 + r2)) / 2;
}
