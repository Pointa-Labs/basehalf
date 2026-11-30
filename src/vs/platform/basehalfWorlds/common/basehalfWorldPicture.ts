/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { drawBaseHalfWorldLegend } from './basehalfWorldPictureLegend.js';

/**
 * Draws a picture of built bodies without a graphics card, so that the
 * command for agents and the card of a world make the same picture anywhere
 * (docs/specs/worlds.md, "The command for agents" and "The card"). The view
 * is parallel, as a drawing's is: equal lengths look equal wherever they are.
 * This module imports nothing.
 */

/** The triangles and the edges of one body. */
export interface IBaseHalfWorldMesh {
	/** The corners, three numbers each. */
	readonly positions: Float32Array;
	/** The direction out of the body at each corner, three numbers each. */
	readonly normals: Float32Array;
	/** The triangles, three corners each. */
	readonly triangles: Uint32Array;
	/** For each triangle, the face of the body it lies on. */
	readonly triangleFaces: Uint32Array;
	/** The edges as line pieces, six numbers each: from and to. */
	readonly edges: Float32Array;
}

export type BaseHalfWorldColor = readonly [number, number, number];

export interface IBaseHalfWorldPictureBody {
	readonly mesh: IBaseHalfWorldMesh;
	/** Red, green, and blue, each from 0 to 255. */
	readonly color: BaseHalfWorldColor;
}

/** The part of a mesh whose triangles are kept, with the edges of the whole or with none. */
export function baseHalfWorldMeshPart(mesh: IBaseHalfWorldMesh, keep: (triangle: number) => boolean, edges: boolean): IBaseHalfWorldMesh {
	const triangles: number[] = [];
	const triangleFaces: number[] = [];
	for (let triangle = 0; triangle < mesh.triangleFaces.length; triangle++) {
		if (keep(triangle)) {
			triangles.push(mesh.triangles[triangle * 3], mesh.triangles[triangle * 3 + 1], mesh.triangles[triangle * 3 + 2]);
			triangleFaces.push(mesh.triangleFaces[triangle]);
		}
	}
	return { positions: mesh.positions, normals: mesh.normals, triangles: Uint32Array.from(triangles), triangleFaces: Uint32Array.from(triangleFaces), edges: edges ? mesh.edges : new Float32Array(0) };
}

/**
 * A mesh moved as a run moved its object (docs/specs/world-running.md, "The
 * command for agents", D195): by a turn and a move of twelve numbers by rows,
 * each row of the turn followed by the move along its axis, from `at` in
 * `move`. Its corners and its edges are moved, and its directions turned.
 */
export function baseHalfWorldMovedMesh(mesh: IBaseHalfWorldMesh, move: ArrayLike<number>, at = 0): IBaseHalfWorldMesh {
	const point = (from: Float32Array, moved: boolean): Float32Array => {
		const to = new Float32Array(from.length);
		for (let index = 0; index < from.length; index += 3) {
			const x = from[index], y = from[index + 1], z = from[index + 2];
			for (let row = 0; row < 3; row++) {
				const m = at + row * 4;
				to[index + row] = move[m] * x + move[m + 1] * y + move[m + 2] * z + (moved ? move[m + 3] : 0);
			}
		}
		return to;
	};
	return { positions: point(mesh.positions, true), normals: point(mesh.normals, false), triangles: mesh.triangles, triangleFaces: mesh.triangleFaces, edges: point(mesh.edges, true) };
}

/**
 * A body as the bodies a picture draws: one, or, where faces have a colour
 * of their own (the parts of a board), one for each colour. The faces
 * without one are drawn in the body's, and the edges are drawn once.
 */
export function baseHalfWorldPictureBodies(mesh: IBaseHalfWorldMesh, color: BaseHalfWorldColor, faceColors: readonly (string | undefined)[] | undefined, colorOf: (written: string) => BaseHalfWorldColor): IBaseHalfWorldPictureBody[] {
	if (!faceColors || faceColors.every(each => each === undefined)) {
		return [{ mesh, color }];
	}
	return [...new Set(faceColors)].map((written, index) => ({
		mesh: baseHalfWorldMeshPart(mesh, triangle => faceColors[mesh.triangleFaces[triangle]] === written, index === 0),
		color: written === undefined ? color : colorOf(written)
	}));
}

export const BASEHALF_WORLD_VIEWS = ['iso', 'below', 'front', 'back', 'left', 'right', 'top', 'bottom'] as const;
export type BaseHalfWorldView = typeof BASEHALF_WORLD_VIEWS[number];

export interface IBaseHalfWorldPictureOptions {
	readonly width: number;
	readonly height: number;
	readonly view: BaseHalfWorldView;
	/** What is behind the bodies, or nothing for a picture that is clear there. */
	readonly background: BaseHalfWorldColor | undefined;
	readonly edgeColor: BaseHalfWorldColor;
	/**
	 * What is drawn over the picture, through whatever hides it: each as a tint
	 * of its colour over what is there, with its edges in that colour. The
	 * space two objects share is drawn so. They do not change what the picture
	 * frames.
	 */
	readonly marks?: readonly IBaseHalfWorldPictureBody[];
	/** Whether the picture says its size and its directions: a bar with its millimetres, and the three axes. */
	readonly legend?: boolean;
}

/** How much of a mark's colour lies over what the picture shows under it. */
export const BASEHALF_WORLD_MARK_TINT = 0.6;

export interface IBaseHalfWorldPicture {
	readonly width: number;
	readonly height: number;
	/** Red, green, blue, and opacity for each point, row by row from the top. */
	readonly pixels: Uint8ClampedArray;
	/** The part of the picture's points that a body covers, from 0 to 1. */
	readonly covered: number;
}

type Vec3 = readonly [number, number, number];

/**
 * Where the eye is for each view, as a direction from the middle of the world,
 * and which way is up in the picture. `x` is to the right, `y` away from the
 * viewer, and `z` up, so the front is seen from `-y`.
 */
const VIEWS: Readonly<Record<BaseHalfWorldView, { readonly eye: Vec3; readonly up: Vec3 }>> = {
	iso: { eye: [1, -1, 1], up: [0, 0, 1] },
	// As `iso`, from under the world: what stands on the ground is seen from below.
	below: { eye: [1, -1, -1], up: [0, 0, 1] },
	front: { eye: [0, -1, 0], up: [0, 0, 1] },
	back: { eye: [0, 1, 0], up: [0, 0, 1] },
	left: { eye: [-1, 0, 0], up: [0, 0, 1] },
	right: { eye: [1, 0, 0], up: [0, 0, 1] },
	top: { eye: [0, 0, 1], up: [0, 1, 0] },
	bottom: { eye: [0, 0, -1], up: [0, -1, 0] }
};

/** How much of the shorter side of the picture the bodies fill; the world view opens on the same share of its frame. */
export const BASEHALF_WORLD_PICTURE_FILL = 0.84;
/** Each point of the picture is worked out from this many points a side. */
const SAMPLES = 2;
/** The width of an edge's line, in points of the picture; the world view draws its edges as wide. */
export const BASEHALF_WORLD_EDGE_WIDTH = 1.25;
/**
 * The light of a picture, which the world view shares so that a card and the
 * view it opens into are lit alike: it follows the eye, from its upper left,
 * by these shares of the directions to the right and up for one towards the
 * eye; and `ambient` of the whole comes from everywhere, so that no face is
 * black.
 */
export const BASEHALF_WORLD_LIGHT = { right: -0.25, up: 0.5, ambient: 0.52 } as const;

function normalize(a: Vec3): Vec3 {
	const size = Math.hypot(a[0], a[1], a[2]) || 1;
	return [a[0] / size, a[1] / size, a[2] / size];
}

function cross(a: Vec3, b: Vec3): Vec3 {
	return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot(a: Vec3, b: Vec3): number {
	return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/** The directions of a view: to the right and up in the picture, and towards the eye. */
export function baseHalfWorldViewAxes(view: BaseHalfWorldView): { readonly right: Vec3; readonly up: Vec3; readonly toEye: Vec3 } {
	const toEye = normalize(VIEWS[view].eye);
	const right = normalize(cross(VIEWS[view].up, toEye));
	return { right, up: cross(toEye, right), toEye };
}

export function drawBaseHalfWorldPicture(bodies: readonly IBaseHalfWorldPictureBody[], options: IBaseHalfWorldPictureOptions): IBaseHalfWorldPicture {
	const width = Math.max(1, Math.round(options.width));
	const height = Math.max(1, Math.round(options.height));
	const w = width * SAMPLES;
	const h = height * SAMPLES;
	const { right, up, toEye } = baseHalfWorldViewAxes(options.view);

	// The frame: what the bodies span to the right and up, as this view sees them.
	let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
	for (const body of bodies) {
		const positions = body.mesh.positions;
		for (let i = 0; i < positions.length; i += 3) {
			const point: Vec3 = [positions[i], positions[i + 1], positions[i + 2]];
			const x = dot(point, right), y = dot(point, up), z = dot(point, toEye);
			minX = Math.min(minX, x); maxX = Math.max(maxX, x);
			minY = Math.min(minY, y); maxY = Math.max(maxY, y);
			minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
		}
	}
	const color = new Float32Array(w * h * 3);
	const cover = new Uint8Array(w * h);
	const depth = new Float32Array(w * h).fill(-Infinity);
	// How many samples a millimetre of the world is, once it is known.
	let samplesPerMillimetre: number | undefined;
	if (Number.isFinite(minX)) {
		const spanX = Math.max(maxX - minX, 1e-9);
		const spanY = Math.max(maxY - minY, 1e-9);
		const scale = Math.min(w * BASEHALF_WORLD_PICTURE_FILL / spanX, h * BASEHALF_WORLD_PICTURE_FILL / spanY);
		samplesPerMillimetre = scale;
		const centerX = (minX + maxX) / 2, centerY = (minY + maxY) / 2;
		const depthSpan = Math.max(maxZ - minZ, 1e-9);
		const project = (x: number, y: number, z: number): Vec3 => {
			const point: Vec3 = [x, y, z];
			return [w / 2 + (dot(point, right) - centerX) * scale, h / 2 - (dot(point, up) - centerY) * scale, dot(point, toEye)];
		};
		// Light from the eye's upper left, with light from everywhere under it, so that no face is black.
		const { right: lightRight, up: lightUp } = BASEHALF_WORLD_LIGHT;
		const light = normalize([right[0] * lightRight + up[0] * lightUp + toEye[0], right[1] * lightRight + up[1] * lightUp + toEye[1], right[2] * lightRight + up[2] * lightUp + toEye[2]]);
		for (const body of bodies) {
			drawTriangles(body, project, light, toEye, color, cover, depth, w, h);
		}
		const lift = depthSpan * 2e-3 + 1e-6;
		const half = BASEHALF_WORLD_EDGE_WIDTH * SAMPLES / 2;
		for (const body of bodies) {
			const edges = body.mesh.edges;
			for (let i = 0; i < edges.length; i += 6) {
				drawLine(project(edges[i], edges[i + 1], edges[i + 2]), project(edges[i + 3], edges[i + 4], edges[i + 5]), half, lift, options.edgeColor, color, cover, depth, w, h);
			}
		}
		// A mark is drawn after everything and through it: nothing is in front of it.
		for (const mark of options.marks ?? []) {
			const tinted = new Uint8Array(w * h);
			const through = new Float32Array(w * h).fill(-Infinity);
			const { positions, triangles } = mark.mesh;
			for (let t = 0; t < triangles.length; t += 3) {
				const [a, b, c] = [0, 1, 2].map(corner => {
					const at = triangles[t + corner] * 3;
					return project(positions[at], positions[at + 1], positions[at + 2]);
				});
				const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
				if (Math.abs(area) < 1e-12) {
					continue;
				}
				for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(h - 1, Math.ceil(Math.max(a[1], b[1], c[1]))); y++) {
					for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(w - 1, Math.ceil(Math.max(a[0], b[0], c[0]))); x++) {
						const px = x + 0.5, py = y + 0.5;
						const wa = ((b[0] - px) * (c[1] - py) - (c[0] - px) * (b[1] - py)) / area;
						const wb = ((c[0] - px) * (a[1] - py) - (a[0] - px) * (c[1] - py)) / area;
						const index = y * w + x;
						if (wa < 0 || wb < 0 || 1 - wa - wb < 0 || tinted[index]) {
							continue;
						}
						// Each point is tinted once, however many of the mark's faces lie over it.
						tinted[index] = 1;
						for (let channel = 0; channel < 3; channel++) {
							const under = cover[index] ? color[index * 3 + channel] : (options.background?.[channel] ?? 0);
							color[index * 3 + channel] = under + (mark.color[channel] - under) * BASEHALF_WORLD_MARK_TINT;
						}
						cover[index] = 1;
					}
				}
			}
			const edges = mark.mesh.edges;
			for (let i = 0; i < edges.length; i += 6) {
				drawLine(project(edges[i], edges[i + 1], edges[i + 2]), project(edges[i + 3], edges[i + 4], edges[i + 5]), half, 0, mark.color, color, cover, through, w, h);
			}
		}
	}

	// Each point of the picture is the mean of its samples.
	const pixels = new Uint8ClampedArray(width * height * 4);
	const background = options.background;
	let covered = 0;
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			let r = 0, g = 0, b = 0, hits = 0;
			for (let sy = 0; sy < SAMPLES; sy++) {
				for (let sx = 0; sx < SAMPLES; sx++) {
					const index = (y * SAMPLES + sy) * w + x * SAMPLES + sx;
					if (cover[index]) {
						r += color[index * 3]; g += color[index * 3 + 1]; b += color[index * 3 + 2];
						hits++;
					}
				}
			}
			const total = SAMPLES * SAMPLES;
			const out = (y * width + x) * 4;
			if (hits > 0) {
				covered++;
			}
			if (background) {
				const rest = total - hits;
				pixels[out] = (r + rest * background[0]) / total;
				pixels[out + 1] = (g + rest * background[1]) / total;
				pixels[out + 2] = (b + rest * background[2]) / total;
				pixels[out + 3] = 255;
			} else if (hits > 0) {
				pixels[out] = r / hits; pixels[out + 1] = g / hits; pixels[out + 2] = b / hits;
				pixels[out + 3] = 255 * hits / total;
			}
		}
	}
	if (options.legend && samplesPerMillimetre !== undefined) {
		drawBaseHalfWorldLegend({ width, height, pixels }, samplesPerMillimetre / SAMPLES, right, up);
	}
	return { width, height, pixels, covered: covered / (width * height) };
}

function drawTriangles(body: IBaseHalfWorldPictureBody, project: (x: number, y: number, z: number) => Vec3, light: Vec3, toEye: Vec3,
	color: Float32Array, cover: Uint8Array, depth: Float32Array, w: number, h: number): void {
	const { positions, normals, triangles } = body.mesh;
	const base = body.color;
	const shade = (index: number): number => {
		let normal: Vec3 = [normals[index * 3], normals[index * 3 + 1], normals[index * 3 + 2]];
		// A face seen from behind (an open or a cut body) is lit as its other side.
		if (dot(normal, toEye) < 0) {
			normal = [-normal[0], -normal[1], -normal[2]];
		}
		return BASEHALF_WORLD_LIGHT.ambient + (1 - BASEHALF_WORLD_LIGHT.ambient) * Math.max(0, dot(normal, light));
	};
	for (let t = 0; t < triangles.length; t += 3) {
		const ia = triangles[t], ib = triangles[t + 1], ic = triangles[t + 2];
		const a = project(positions[ia * 3], positions[ia * 3 + 1], positions[ia * 3 + 2]);
		const b = project(positions[ib * 3], positions[ib * 3 + 1], positions[ib * 3 + 2]);
		const c = project(positions[ic * 3], positions[ic * 3 + 1], positions[ic * 3 + 2]);
		const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
		if (Math.abs(area) < 1e-12) {
			continue;
		}
		const sa = shade(ia), sb = shade(ib), sc = shade(ic);
		const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
		const x1 = Math.min(w - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
		const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
		const y1 = Math.min(h - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
		for (let y = y0; y <= y1; y++) {
			const py = y + 0.5;
			for (let x = x0; x <= x1; x++) {
				const px = x + 0.5;
				const wa = ((b[0] - px) * (c[1] - py) - (c[0] - px) * (b[1] - py)) / area;
				const wb = ((c[0] - px) * (a[1] - py) - (a[0] - px) * (c[1] - py)) / area;
				const wc = 1 - wa - wb;
				if (wa < 0 || wb < 0 || wc < 0) {
					continue;
				}
				const z = wa * a[2] + wb * b[2] + wc * c[2];
				const index = y * w + x;
				if (z <= depth[index]) {
					continue;
				}
				depth[index] = z;
				cover[index] = 1;
				const lit = wa * sa + wb * sb + wc * sc;
				color[index * 3] = base[0] * lit;
				color[index * 3 + 1] = base[1] * lit;
				color[index * 3 + 2] = base[2] * lit;
			}
		}
	}
}

/** A line over what is drawn, where the bodies do not hide it. */
function drawLine(a: Vec3, b: Vec3, half: number, lift: number, line: BaseHalfWorldColor,
	color: Float32Array, cover: Uint8Array, depth: Float32Array, w: number, h: number): void {
	const dx = b[0] - a[0], dy = b[1] - a[1];
	const lengthSquared = dx * dx + dy * dy;
	const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - half));
	const x1 = Math.min(w - 1, Math.ceil(Math.max(a[0], b[0]) + half));
	const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - half));
	const y1 = Math.min(h - 1, Math.ceil(Math.max(a[1], b[1]) + half));
	for (let y = y0; y <= y1; y++) {
		for (let x = x0; x <= x1; x++) {
			const px = x + 0.5 - a[0], py = y + 0.5 - a[1];
			const along = lengthSquared > 0 ? Math.max(0, Math.min(1, (px * dx + py * dy) / lengthSquared)) : 0;
			const ox = px - along * dx, oy = py - along * dy;
			if (ox * ox + oy * oy > half * half) {
				continue;
			}
			const index = y * w + x;
			const z = a[2] + along * (b[2] - a[2]) + lift;
			if (z < depth[index]) {
				continue;
			}
			cover[index] = 1;
			color[index * 3] = line[0];
			color[index * 3 + 1] = line[1];
			color[index * 3 + 2] = line[2];
		}
	}
}
