/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldVec3 } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { baseHalfWorldDepths, baseHalfWorldRayAt, baseHalfWorldToEyeFrom, IBaseHalfWorldLook, IBaseHalfWorldViewPoint, IBaseHalfWorldViewSize } from './basehalfWorldLook.js';

/**
 * Where a hand that has a body at a point pulls that point to, with the
 * pointer at a place of the view (docs/specs/world-running.md, "A run in the
 * world view", D217): where the line under the pointer meets the plane through
 * the point that faces the eye. So the point follows the pointer across the
 * view and comes neither nearer the eye nor farther from it. Nothing where
 * that line does not meet the plane.
 */
export function baseHalfWorldPullPlace(look: IBaseHalfWorldLook, size: IBaseHalfWorldViewSize, at: IBaseHalfWorldViewPoint, point: BaseHalfWorldVec3): BaseHalfWorldVec3 | undefined {
	const facing = baseHalfWorldToEyeFrom(look, point);
	const { towards } = baseHalfWorldDepths(look, [{ min: point, max: point }]);
	const ray = baseHalfWorldRayAt(look, size, at, towards + 1);
	const along = ray.direction[0] * facing[0] + ray.direction[1] * facing[1] + ray.direction[2] * facing[2];
	if (!(Math.abs(along) > 1e-9)) {
		return undefined;
	}
	const far = ((point[0] - ray.origin[0]) * facing[0] + (point[1] - ray.origin[1]) * facing[1] + (point[2] - ray.origin[2]) * facing[2]) / along;
	const place: BaseHalfWorldVec3 = [ray.origin[0] + ray.direction[0] * far, ray.origin[1] + ray.direction[1] * far, ray.origin[2] + ray.direction[2] * far];
	return place.every(Number.isFinite) ? place : undefined;
}
