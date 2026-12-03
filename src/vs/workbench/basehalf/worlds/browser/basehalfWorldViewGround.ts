/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { BufferGeometry, Mesh, Scene, ShaderMaterial } from 'three';
import { BaseHalfWorldVec3 } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { BASEHALF_WORLD_NEAREST, baseHalfWorldAxisOfLook, baseHalfWorldEyeDistance, baseHalfWorldLookAxes, IBaseHalfWorldLook, IBaseHalfWorldViewSize, isBaseHalfWorldLookParallel } from '../common/basehalfWorldLook.js';
import { IBaseHalfWorldViewVendor } from './basehalfWorldViewVendor.js';

/** The colour of a line as red, green, and blue from 0 to 1. */
type Paint = readonly [number, number, number];

/** The finest lines that are drawn stand at least this many pixels apart. */
const GROUND_SPACING = 6;
/** How strong a line is, and every tenth line. */
const GROUND_THIN = 0.22;
const GROUND_STRONG = 0.5;
/** How wide a line of the grid and an axis are, in pixels of the view. */
const GROUND_LINE = 1;
const GROUND_AXIS = 1.75;
/** The ground is clear where the eye's line lies along it, and as strong as it is from this sine of the angle between them on. */
const GROUND_FADE = 0.2;
/** From below the ground is drawn at this share of its strength. */
const GROUND_FROM_BELOW = 0.5;

// One triangle over the whole view: for each point of the view the eye's line is met with the plane of the grid.
const GROUND_VERTEX_SHADER = `
uniform vec2 size;
varying vec2 vAt;
void main() {
	vAt = position.xy * size * 0.5;
	gl_Position = vec4(position.xy, 0.0, 1.0);
}`;
// The finest lines fade in as the eye comes nearer, and become every tenth line of finer ones. The depth is that of the
// plane, a little farther, so that a face that lies in the plane hides the grid; what is beyond everything that is drawn is
// as far as it can be, and what is nearer than that as near.
const GROUND_FRAGMENT_SHADER = `
uniform mat4 projectionMatrix;
uniform vec3 start;
uniform vec3 right;
uniform vec3 up;
uniform vec3 away;
uniform float beside;
uniform float aslant;
uniform vec3 along;
uniform vec3 across;
uniform vec3 normal;
uniform float nearest;
uniform float backdrop;
uniform float ratio;
uniform vec3 paint;
uniform vec3 alongPaint;
uniform vec3 acrossPaint;
uniform float strength;
varying vec2 vAt;
vec2 near(vec2 p, vec2 pixel, float cell, float width) {
	vec2 from = abs(fract(p / cell - 0.5) - 0.5) * cell / pixel;
	return clamp((width * 0.5 - from) * ratio + 0.5, 0.0, 1.0);
}
float lines(vec2 p, vec2 pixel, float cell) {
	vec2 on = near(p, pixel, cell, ${GROUND_LINE.toFixed(2)});
	return max(on.x, on.y);
}
void main() {
	vec3 aside = right * vAt.x + up * vAt.y;
	vec3 from = start + aside * beside;
	vec3 way = away + aside * aslant;
	float down = dot(way, normal);
	float far = -dot(from, normal) / (abs(down) > 1e-9 ? down : 1e-9);
	vec3 place = from + way * far;
	vec2 p = vec2(dot(place, along), dot(place, across));
	// How far on the plane a pixel of the view goes, along each of its axes.
	vec2 pixel = max(vec2(length(vec2(dFdx(p.x), dFdy(p.x))), length(vec2(dFdx(p.y), dFdy(p.y)))) * ratio, vec2(1e-9));
	float depth = (projectionMatrix[3][2] - projectionMatrix[2][2] * far) / (projectionMatrix[3][3] - projectionMatrix[2][3] * far) * 0.5 + 0.5;
	float slope = fwidth(depth);
	if (far < nearest) {
		discard;
	}
	float level = log(length(pixel) * ${GROUND_SPACING.toFixed(1)}) / log(10.0);
	float cell = pow(10.0, ceil(level));
	float finer = ceil(level) - level;
	float grid = max(${GROUND_THIN.toFixed(2)} * finer * lines(p, pixel, cell), max(
		mix(${GROUND_THIN.toFixed(2)}, ${GROUND_STRONG.toFixed(2)}, finer) * lines(p, pixel, cell * 10.0),
		${GROUND_STRONG.toFixed(2)} * lines(p, pixel, cell * 100.0)));
	vec2 axis = clamp((${(GROUND_AXIS / 2).toFixed(3)} - abs(p) / pixel) * ratio + 0.5, 0.0, 1.0);
	vec3 color = mix(mix(paint, acrossPaint, axis.x), alongPaint, axis.y);
	float facing = abs(down) / length(way);
	float alpha = max(grid, max(axis.x, axis.y)) * smoothstep(0.0, ${GROUND_FADE.toFixed(2)}, facing) * strength;
	if (alpha < 0.004) {
		discard;
	}
	gl_FragColor = vec4(color, alpha);
	gl_FragDepth = backdrop > 0.5 ? 1.0 : clamp(depth + 2.0 * slope + 1e-6, 0.0, 1.0);
}`;

/** An axis of the world as a direction. */
function unit(axis: number): BaseHalfWorldVec3 {
	return [axis === 0 ? 1 : 0, axis === 1 ? 1 : 0, axis === 2 ? 1 : 0];
}

/**
 * The ground of a world and its axes (docs/specs/worlds.md, "The world
 * view", "The ground and the axes", D215): a grid on the plane `z = 0` that
 * goes to the horizon, with the `x` and the `y` axis through the origin, and
 * in a look straight along `x` or `y` the grid of the plane that faces the
 * eye, behind everything. It is drawn and nothing more: it is no body, no
 * look is fitted to it, and nothing points at it.
 */
export class BaseHalfWorldViewGround {

	private readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
	private axes: readonly [Paint, Paint, Paint] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];

	constructor(three: IBaseHalfWorldViewVendor, private readonly scene: Scene) {
		const geometry = new three.BufferGeometry();
		geometry.setAttribute('position', new three.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
		const direction = () => ({ value: new three.Vector3() });
		this.mesh = new three.Mesh(geometry, new three.ShaderMaterial({
			vertexShader: GROUND_VERTEX_SHADER,
			fragmentShader: GROUND_FRAGMENT_SHADER,
			uniforms: {
				size: { value: [1, 1] }, start: direction(), right: direction(), up: direction(), away: direction(), along: direction(), across: direction(), normal: direction(),
				beside: { value: 0 }, aslant: { value: 0 }, nearest: { value: 0 }, backdrop: { value: 0 }, ratio: { value: 1 }, strength: { value: 1 },
				paint: { value: [0, 0, 0] }, alongPaint: { value: [0, 0, 0] }, acrossPaint: { value: [0, 0, 0] }
			},
			// The bodies before it hide it, and it hides nothing.
			transparent: true,
			depthWrite: false
		}));
		this.mesh.frustumCulled = false;
		// After the bodies, and before all that is seen through.
		this.mesh.renderOrder = -1;
		this.mesh.visible = false;
		scene.add(this.mesh);
	}

	setVisible(visible: boolean): void {
		this.mesh.visible = visible;
	}

	setColors(grid: Paint, axes: readonly [Paint, Paint, Paint]): void {
		this.mesh.material.uniforms.paint.value = [...grid];
		this.axes = axes;
	}

	/** Places the grid for a look. `camera` is where the camera stands that the bodies are drawn with. */
	place(look: IBaseHalfWorldLook, camera: BaseHalfWorldVec3, size: IBaseHalfWorldViewSize, pixelRatio: number): void {
		if (!this.mesh.visible) {
			return;
		}
		const { right, up, toEye } = baseHalfWorldLookAxes(look);
		const parallel = isBaseHalfWorldLookParallel(look);
		const uniforms = this.mesh.material.uniforms;
		uniforms.size.value = [size.width, size.height];
		uniforms.ratio.value = pixelRatio;
		uniforms.start.value.set(camera[0], camera[1], camera[2]);
		uniforms.right.value.set(right[0], right[1], right[2]);
		uniforms.up.value.set(up[0], up[1], up[2]);
		uniforms.away.value.set(-toEye[0], -toEye[1], -toEye[2]);
		// A parallel look's lines start beside one another, and those of one with near and far part from the eye.
		uniforms.beside.value = parallel ? 1 / look.scale : 0;
		uniforms.aslant.value = parallel ? 0 : 1 / look.focal;
		uniforms.nearest.value = parallel ? -1e12 : baseHalfWorldEyeDistance(look) * BASEHALF_WORLD_NEAREST;
		const faced = baseHalfWorldAxisOfLook(look)?.axis ?? 2;
		const backdrop = faced !== 2;
		const [first, second] = faced === 0 ? [1, 2] : faced === 1 ? [0, 2] : [0, 1];
		const along = unit(first), across = unit(second), normal = unit(faced);
		uniforms.along.value.set(along[0], along[1], along[2]);
		uniforms.across.value.set(across[0], across[1], across[2]);
		uniforms.normal.value.set(normal[0], normal[1], normal[2]);
		uniforms.alongPaint.value = [...this.axes[first]];
		uniforms.acrossPaint.value = [...this.axes[second]];
		uniforms.backdrop.value = backdrop ? 1 : 0;
		uniforms.strength.value = backdrop || (parallel ? toEye[2] : camera[2]) >= 0 ? 1 : GROUND_FROM_BELOW;
	}

	dispose(): void {
		this.scene.remove(this.mesh);
		this.mesh.geometry.dispose();
		this.mesh.material.dispose();
	}
}
