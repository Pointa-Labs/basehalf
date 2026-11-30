/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldGear, BaseHalfWorldStep, BaseHalfWorldVec2 } from './basehalfWorldFormat.js';

/**
 * Gears by their standard (docs/specs/worlds.md, "Gears", D198): a spur gear
 * and a rack of the basic rack of ISO 53, profile A, at a pressure angle of
 * 20 degrees, an addendum of one module and a dedendum of 1.25, without
 * profile shift, their teeth drawn as their involutes; the steps that make
 * a gear's body; and the convex pieces it touches by in a run, one for each
 * tooth and one for its hub or its back.
 */

/** The pressure angle of the basic rack, in degrees (ISO 53). */
export const BASEHALF_WORLD_GEAR_PRESSURE_ANGLE = 20;
/** The addendum and the dedendum, in modules (ISO 53, profile A). */
const ADDENDUM = 1;
const DEDENDUM = 1.25;
/**
 * How much thinner than half its pitch each tooth is at its pitch circle or
 * line, in modules: a pair at its standard distance has twice this of
 * backlash, 0.05 of a module, as a pair of gears cut to a thickness
 * allowance has, and does not bind on both flanks at once.
 */
export const BASEHALF_WORLD_GEAR_THINNER = 0.025;
/** The points of an involute flank, from where it begins to the tip. */
const FLANK_POINTS = 6;
/** The fewest teeth of a spur gear: fewer at 20 degrees are undercut where they are cut, which this drawing does not do (ISO 21771's limit, z = 2 / sin^2 alpha, is 17.1). */
export const BASEHALF_WORLD_GEAR_TEETH_LEAST = 17;
/** The most teeth of a spur gear or a rack. */
export const BASEHALF_WORLD_GEAR_TEETH_MOST = 400;

/** The involute function, tan(phi) - phi. */
function involute(angle: number): number {
	return Math.tan(angle) - angle;
}

/** The figures of a spur gear, in millimetres: its pitch, base, tip, and root radii, and the half angle of a tooth at its pitch circle. */
export function baseHalfWorldSpurFigures(gear: { readonly module: number; readonly teeth: number }): { readonly pitch: number; readonly base: number; readonly tip: number; readonly root: number; readonly half: number } {
	const m = gear.module, z = gear.teeth;
	const pitch = m * z / 2;
	const alpha = BASEHALF_WORLD_GEAR_PRESSURE_ANGLE * Math.PI / 180;
	return {
		pitch,
		base: pitch * Math.cos(alpha),
		tip: pitch + ADDENDUM * m,
		root: pitch - DEDENDUM * m,
		// The tooth's thickness at its pitch circle is half the pitch, pi m / 2, less the thinning, as an angle about the axis.
		half: (Math.PI * m / 2 - BASEHALF_WORLD_GEAR_THINNER * m) / (2 * pitch)
	};
}

/** What is wrong with a gear's figures, as a sentence, or nothing. */
export function baseHalfWorldGearProblem(gear: BaseHalfWorldGear): string | undefined {
	const field = gear.kind === 'spur' ? '"gear"' : '"rack"';
	if (!Number.isInteger(gear.teeth) || gear.teeth < (gear.kind === 'spur' ? BASEHALF_WORLD_GEAR_TEETH_LEAST : 1) || gear.teeth > BASEHALF_WORLD_GEAR_TEETH_MOST) {
		return gear.kind === 'spur'
			? `${field} has "teeth" a whole number from ${BASEHALF_WORLD_GEAR_TEETH_LEAST} to ${BASEHALF_WORLD_GEAR_TEETH_MOST}: a standard spur gear of fewer teeth at 20 degrees is undercut where it is cut.`
			: `${field} has "teeth" a whole number from 1 to ${BASEHALF_WORLD_GEAR_TEETH_MOST}.`;
	}
	if (gear.kind === 'spur') {
		const figures = baseHalfWorldSpurFigures(gear);
		// A hub of at least a module round the bore, inside the root circle.
		const most = 2 * (figures.root - gear.module);
		if (gear.bore >= most) {
			return `${field} has a "bore" of ${gear.bore} mm, and its root circle is ${Number((2 * figures.root).toFixed(4))} mm across: a bore leaves a hub of a module at least, so it is less than ${Number(most.toFixed(4))} mm.`;
		}
	} else if (gear.height <= DEDENDUM * gear.module) {
		return `${field} has a "height" of ${gear.height} mm from its back to its pitch line, which is more than its dedendum, ${DEDENDUM * gear.module} mm.`;
	}
	return undefined;
}

/** The half angle of a spur gear's tooth at a radius, from its axis to its flank, in radians: its involute above its base circle, the radial line below. */
function halfAngleAt(figures: ReturnType<typeof baseHalfWorldSpurFigures>, radius: number): number {
	const alpha = BASEHALF_WORLD_GEAR_PRESSURE_ANGLE * Math.PI / 180;
	const at = Math.max(radius, figures.base);
	return figures.half + involute(alpha) - involute(Math.acos(figures.base / at));
}

/** The radii of a spur gear's flank points, from its root to its tip: the root, then the involute from where it begins, even in its roll angle. */
function flankRadii(figures: ReturnType<typeof baseHalfWorldSpurFigures>): number[] {
	const from = Math.max(figures.root, figures.base);
	// The roll angle of the involute at a radius, sqrt(r^2 / rb^2 - 1), taken evenly.
	const roll = (radius: number) => Math.sqrt(Math.max(0, radius * radius / (figures.base * figures.base) - 1));
	const [r0, r1] = [roll(from), roll(figures.tip)];
	const radii = Array.from({ length: FLANK_POINTS }, (_, index) => figures.base * Math.sqrt(1 + (r0 + (r1 - r0) * index / (FLANK_POINTS - 1)) ** 2));
	return figures.root < from ? [figures.root, ...radii] : radii;
}

/** A point at a radius and an angle. */
function polar(radius: number, angle: number): BaseHalfWorldVec2 {
	return [radius * Math.cos(angle), radius * Math.sin(angle)];
}

/** One tooth of a spur gear about the angle of its middle, counterclockwise: up its flank on the side of less angle, over its tip, and down the other. */
function spurTooth(figures: ReturnType<typeof baseHalfWorldSpurFigures>, middle: number): BaseHalfWorldVec2[] {
	const radii = flankRadii(figures);
	return [
		...radii.map(radius => polar(radius, middle - halfAngleAt(figures, radius))),
		polar(figures.tip, middle),
		...[...radii].reverse().map(radius => polar(radius, middle + halfAngleAt(figures, radius)))
	];
}

/**
 * The outline of a gear in its own plane, counterclockwise. A spur gear's
 * axis is `z`, the middle of its first tooth on `+x`; a rack's pitch line is
 * `y = 0`, its teeth towards `+y`, from `x = 0` along `+x`, the middle of
 * its first tooth half a pitch from its end.
 */
export function baseHalfWorldGearOutline(gear: BaseHalfWorldGear): BaseHalfWorldVec2[] {
	if (gear.kind === 'rack') {
		const teeth = rackTeeth(gear);
		const m = gear.module, length = gear.teeth * Math.PI * m;
		// Its back, its far end, the teeth from the far end to the near one, and its near end.
		return [[0, -gear.height], [length, -gear.height], [length, -DEDENDUM * m], ...teeth.slice().reverse().flatMap(tooth => tooth.slice().reverse()), [0, -DEDENDUM * m]];
	}
	const figures = baseHalfWorldSpurFigures(gear);
	const points: BaseHalfWorldVec2[] = [];
	for (let index = 0; index < gear.teeth; index++) {
		const middle = 2 * Math.PI * index / gear.teeth;
		points.push(...spurTooth(figures, middle));
		// The root between it and the next tooth, by the middle of the space.
		points.push(polar(figures.root, middle + Math.PI / gear.teeth));
	}
	return points;
}

/** A rack's teeth, each from its root on the side of less x, over its tip, to its root on the other. */
function rackTeeth(gear: BaseHalfWorldGear & { readonly kind: 'rack' }): BaseHalfWorldVec2[][] {
	const m = gear.module, pitch = Math.PI * m;
	const slope = Math.tan(BASEHALF_WORLD_GEAR_PRESSURE_ANGLE * Math.PI / 180);
	const half = (pitch / 2 - BASEHALF_WORLD_GEAR_THINNER * m) / 2;
	const [top, bottom] = [ADDENDUM * m, -DEDENDUM * m];
	return Array.from({ length: gear.teeth }, (_, index) => {
		const middle = (index + 0.5) * pitch;
		return [[middle - half - slope * -bottom, bottom], [middle - half + slope * top, top], [middle + half - slope * top, top], [middle + half + slope * -bottom, bottom]] as BaseHalfWorldVec2[];
	});
}

/**
 * The convex pieces a gear touches by, in its own plane, each a convex
 * polygon: each tooth, from a little inside its root, and its hub, the
 * polygon of its root circle (its bore filled), or a rack's back.
 */
export function baseHalfWorldGearPieces(gear: BaseHalfWorldGear): BaseHalfWorldVec2[][] {
	if (gear.kind === 'rack') {
		const m = gear.module, length = gear.teeth * Math.PI * m;
		// Each tooth reaches a tenth of a module into the back, so that the pieces hold together.
		const teeth = rackTeeth(gear).map(tooth => [[tooth[0][0], tooth[0][1] - 0.1 * m], ...tooth, [tooth[3][0], tooth[3][1] - 0.1 * m]] as BaseHalfWorldVec2[]);
		return [...teeth, [[0, -gear.height], [length, -gear.height], [length, -DEDENDUM * m], [0, -DEDENDUM * m]]];
	}
	const figures = baseHalfWorldSpurFigures(gear);
	const pieces: BaseHalfWorldVec2[][] = [];
	const inner = figures.root - 0.1 * gear.module;
	// A piece's points are its corners alone, no three in a line, so that its hull has no face of no breadth: a flank's radial part
	// and the middle of its tip are left out.
	const radii = flankRadii(figures).filter(radius => radius >= Math.max(figures.root, figures.base));
	for (let index = 0; index < gear.teeth; index++) {
		const middle = 2 * Math.PI * index / gear.teeth;
		const root = halfAngleAt(figures, figures.root);
		// Each tooth reaches a tenth of a module inside its root circle, into the hub.
		pieces.push([
			polar(inner, middle - root),
			...radii.map(radius => polar(radius, middle - halfAngleAt(figures, radius))),
			...[...radii].reverse().map(radius => polar(radius, middle + halfAngleAt(figures, radius))),
			polar(inner, middle + root)
		]);
	}
	// The hub: the polygon whose corners lie on the root circle at each tooth's middle and each space's.
	pieces.push(Array.from({ length: 2 * gear.teeth }, (_, index) => polar(figures.root, Math.PI * index / gear.teeth)));
	return pieces;
}

/**
 * The steps that make a gear's body in its own directions (docs/specs/worlds.md,
 * "Gears"): its outline extruded from `z = 0` to its width, and a spur gear's
 * bore through it. `line` and `path` are those of the object that names it.
 */
export function baseHalfWorldGearSteps(gear: BaseHalfWorldGear, line: number, path: string): BaseHalfWorldStep[] {
	const at = { line, path, copies: [] };
	const steps: BaseHalfWorldStep[] = [{
		...at, name: gear.kind === 'spur' ? 'gear' : 'rack', do: 'extrude', mode: 'add',
		plane: { origin: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], normal: [0, 0, 1] }, on: undefined,
		profile: { kind: 'polygon', points: baseHalfWorldGearOutline(gear), round: 0 }, span: [0, gear.width]
	}];
	if (gear.kind === 'spur' && gear.bore > 0) {
		steps.push({ ...at, name: 'bore', do: 'cylinder', mode: 'cut', from: [0, 0, -1], to: [0, 0, gear.width + 1], radius: gear.bore / 2 });
	}
	return steps;
}

/** How a gear's teeth pass: a spur gear's teeth in a turn, or a rack's pitch, in millimetres. */
export function baseHalfWorldGearPassing(gear: BaseHalfWorldGear): { readonly kind: 'spur'; readonly teeth: number } | { readonly kind: 'rack'; readonly pitch: number } {
	return gear.kind === 'spur' ? { kind: 'spur', teeth: gear.teeth } : { kind: 'rack', pitch: Math.PI * gear.module };
}
