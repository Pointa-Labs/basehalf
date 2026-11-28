/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IDisposable } from '../../../../base/common/lifecycle.js';
import { BASEHALF_WORLD_PICTURE_EDGE } from '../../../../platform/basehalfWorlds/common/basehalfWorldMeshFiles.js';
import { BASEHALF_WORLD_EDGE_WIDTH, BASEHALF_WORLD_LIGHT, BaseHalfWorldColor, IBaseHalfWorldMesh } from '../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';
import type { BufferGeometry, Mesh, OrthographicCamera, Scene, ShaderMaterial, WebGLRenderer } from 'three';
import type { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import type { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { baseHalfWorldLookAxes, IBaseHalfWorldLook, IBaseHalfWorldViewSize } from '../common/basehalfWorldLook.js';
import { IBaseHalfWorldViewVendor } from './basehalfWorldViewVendor.js';

/** A body as the view draws it: its triangles and edges, and its colour as red, green, and blue from 0 to 255. */
export interface IBaseHalfWorldSceneBody {
	readonly mesh: IBaseHalfWorldMesh;
	readonly color: BaseHalfWorldColor;
}

/** What is drawn as selected: faces of a body tinted, and lines drawn stronger. */
export interface IBaseHalfWorldSceneMark {
	/** The body, by its place in the list. */
	readonly body: number;
	/** The faces that are tinted, by their places in the body's faces. */
	readonly faces: readonly number[];
	/** The lines drawn stronger, six numbers each. */
	readonly lines: Float32Array;
}

/** The colours of what BaseHalf draws on a world, each part from 0 to 1 (worlds, "Colours"). */
export interface IBaseHalfWorldSceneColors {
	/** The tint of a selected face: red, green, blue, and how much of it covers the face. */
	readonly tint: readonly [number, number, number, number];
	/** The stronger lines around what is selected. */
	readonly strongEdge: readonly [number, number, number];
	/** The edges of a body that shares space with another. */
	readonly problemEdge: readonly [number, number, number];
}

/**
 * What draws a world (docs/specs/worlds.md, "The world view"). The view
 * holds the look, the bodies, and the selection, and tells this what to
 * draw; this draws one picture each time it is asked and nothing in between.
 * It is the one part of the view that needs a graphics context, so that the
 * rest is tested without one.
 */
export interface IBaseHalfWorldViewScene extends IDisposable {
	/** The element the world is drawn on. */
	readonly element: HTMLCanvasElement;
	/** The bodies, in the order of the objects; an object without a body keeps its place. */
	setBodies(bodies: readonly (IBaseHalfWorldSceneBody | undefined)[]): void;
	setMark(mark: IBaseHalfWorldSceneMark | undefined): void;
	/** The bodies that share space with another, by their places in the list: their edges are drawn as a problem. */
	setProblemBodies(bodies: readonly number[]): void;
	setColors(colors: IBaseHalfWorldSceneColors): void;
	/** The size of the view in its own pixels, and how many pixels of the device one of them is. */
	setSize(size: IBaseHalfWorldViewSize, pixelRatio: number): void;
	/** Draws the bodies as a look sees them. `reach` is how far a body can be from the middle of the view. */
	draw(look: IBaseHalfWorldLook, reach: number): void;
}

// A corner's colour is its body's colour by how much light its side gets: the light of the
// picture on the card, which follows the eye, and light from everywhere under it, so that no
// face is black. The mesh gives a direction for each corner and shares no corner between two
// faces, so a round face is lit smoothly and the line between two faces is sharp.
const BODY_VERTEX_SHADER = `
attribute float marked;
varying vec3 vNormal;
varying float vMarked;
void main() {
	vNormal = normalMatrix * normal;
	vMarked = marked;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const BODY_FRAGMENT_SHADER = `
uniform vec3 bodyColor;
uniform vec4 tint;
uniform vec3 light;
uniform float ambient;
varying vec3 vNormal;
varying float vMarked;
void main() {
	vec3 normal = normalize(vNormal);
	// A face seen from behind, of an open or a cut body, is lit as its other side.
	if (normal.z < 0.0) {
		normal = -normal;
	}
	float lit = ambient + (1.0 - ambient) * max(0.0, dot(normal, light));
	vec3 color = mix(bodyColor * lit, tint.rgb, tint.a * step(0.5, vMarked));
	gl_FragColor = vec4(color, 1.0);
}`;

/** How much wider than an edge the lines around what is selected are. */
const STRONG_EDGE_WIDTH = BASEHALF_WORLD_EDGE_WIDTH * 2;
/** The colour space the colours of a world are written in, as the renderer names it. */
const SRGB = 'srgb';

interface IDrawnBody {
	readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
	readonly edges: LineSegments2 | undefined;
	/** For each corner, whether its face is tinted. */
	readonly marked: Float32Array;
	readonly source: IBaseHalfWorldMesh;
}

/** The world drawn with WebGL through three.js. */
export class BaseHalfWorldThreeScene implements IBaseHalfWorldViewScene {

	readonly element: HTMLCanvasElement;
	private readonly renderer: WebGLRenderer;
	private readonly scene: Scene;
	private readonly camera: OrthographicCamera;
	private readonly edgeMaterial: LineMaterial;
	private readonly strongEdgeMaterial: LineMaterial;
	private readonly problemEdgeMaterial: LineMaterial;
	private readonly light: readonly [number, number, number];
	private bodies: (IDrawnBody | undefined)[] = [];
	private strongEdges: LineSegments2 | undefined;
	private mark: IBaseHalfWorldSceneMark | undefined;
	private problemBodies: ReadonlySet<number> = new Set();
	private colors: IBaseHalfWorldSceneColors = { tint: [0, 0, 0, 0], strongEdge: [0, 0, 0], problemEdge: [0, 0, 0] };
	private size: IBaseHalfWorldViewSize = { width: 0, height: 0 };

	constructor(private readonly three: IBaseHalfWorldViewVendor) {
		// What is behind the world is Card Detail's own background: the picture is clear there.
		this.renderer = new three.WebGLRenderer({ antialias: true, alpha: true });
		this.renderer.setClearAlpha(0);
		this.element = this.renderer.domElement;
		this.scene = new three.Scene();
		this.camera = new three.OrthographicCamera();
		// The light in the eye's own directions: to the right, up, and towards the eye.
		const size = Math.hypot(BASEHALF_WORLD_LIGHT.right, BASEHALF_WORLD_LIGHT.up, 1);
		this.light = [BASEHALF_WORLD_LIGHT.right / size, BASEHALF_WORLD_LIGHT.up / size, 1 / size];
		this.edgeMaterial = new three.LineMaterial({ linewidth: BASEHALF_WORLD_EDGE_WIDTH });
		this.edgeMaterial.color.setRGB(BASEHALF_WORLD_PICTURE_EDGE[0] / 255, BASEHALF_WORLD_PICTURE_EDGE[1] / 255, BASEHALF_WORLD_PICTURE_EDGE[2] / 255, SRGB);
		// The stronger lines stand a little forward: they follow the triangles of a face, which leave the body's
		// own edge by a hair here and there, and would show in dashes where the edge's line came before them.
		this.strongEdgeMaterial = new three.LineMaterial({ linewidth: STRONG_EDGE_WIDTH, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
		// The edges of a body that shares space are its own edges, as wide as the lines around what is selected.
		this.problemEdgeMaterial = new three.LineMaterial({ linewidth: STRONG_EDGE_WIDTH });
	}

	setBodies(bodies: readonly (IBaseHalfWorldSceneBody | undefined)[]): void {
		this.clearBodies();
		this.bodies = bodies.map(body => body ? this.drawnBody(body) : undefined);
		this.applyProblemBodies();
		this.applyMark();
	}

	setProblemBodies(bodies: readonly number[]): void {
		this.problemBodies = new Set(bodies);
		this.applyProblemBodies();
	}

	setMark(mark: IBaseHalfWorldSceneMark | undefined): void {
		this.mark = mark;
		this.applyMark();
	}

	setColors(colors: IBaseHalfWorldSceneColors): void {
		this.colors = colors;
		this.strongEdgeMaterial.color.setRGB(colors.strongEdge[0], colors.strongEdge[1], colors.strongEdge[2], SRGB);
		this.problemEdgeMaterial.color.setRGB(colors.problemEdge[0], colors.problemEdge[1], colors.problemEdge[2], SRGB);
		for (const body of this.bodies) {
			body?.mesh.material.uniforms.tint.value.splice(0, 4, ...colors.tint);
		}
	}

	setSize(size: IBaseHalfWorldViewSize, pixelRatio: number): void {
		this.size = size;
		this.renderer.setPixelRatio(pixelRatio);
		// The stylesheet sizes the element; this sizes what is drawn on it.
		this.renderer.setSize(size.width, size.height, false);
	}

	draw(look: IBaseHalfWorldLook, reach: number): void {
		if (!(this.size.width > 0) || !(this.size.height > 0)) {
			return;
		}
		const { up, toEye } = baseHalfWorldLookAxes(look);
		// The eye stands beyond every body, and sees as far behind the middle of the view as before it.
		const distance = reach * 1.01 + 1;
		const camera = this.camera;
		camera.left = -this.size.width / 2 / look.scale;
		camera.right = this.size.width / 2 / look.scale;
		camera.top = this.size.height / 2 / look.scale;
		camera.bottom = -this.size.height / 2 / look.scale;
		camera.near = 0;
		camera.far = distance * 2;
		camera.position.set(look.center[0] + toEye[0] * distance, look.center[1] + toEye[1] * distance, look.center[2] + toEye[2] * distance);
		camera.up.set(up[0], up[1], up[2]);
		camera.lookAt(look.center[0], look.center[1], look.center[2]);
		camera.updateProjectionMatrix();
		this.renderer.render(this.scene, camera);
	}

	dispose(): void {
		this.clearBodies();
		this.edgeMaterial.dispose();
		this.strongEdgeMaterial.dispose();
		this.problemEdgeMaterial.dispose();
		this.renderer.dispose();
		// A window keeps few graphics contexts, and the terminal draws with them too: this one is given back now, not when memory is collected.
		this.renderer.forceContextLoss();
		this.element.remove();
	}

	private drawnBody(body: IBaseHalfWorldSceneBody): IDrawnBody {
		const three = this.three;
		const source = body.mesh;
		const geometry = new three.BufferGeometry();
		geometry.setAttribute('position', new three.BufferAttribute(source.positions, 3));
		geometry.setAttribute('normal', new three.BufferAttribute(source.normals, 3));
		const marked = new Float32Array(source.positions.length / 3);
		geometry.setAttribute('marked', new three.BufferAttribute(marked, 1));
		geometry.setIndex(new three.BufferAttribute(source.triangles, 1));
		const material = new three.ShaderMaterial({
			vertexShader: BODY_VERTEX_SHADER,
			fragmentShader: BODY_FRAGMENT_SHADER,
			uniforms: {
				bodyColor: { value: [body.color[0] / 255, body.color[1] / 255, body.color[2] / 255] },
				tint: { value: [...this.colors.tint] },
				light: { value: [...this.light] },
				ambient: { value: BASEHALF_WORLD_LIGHT.ambient }
			},
			// An open or a cut body shows its inside.
			side: three.DoubleSide,
			// The bodies stand a little back, so that an edge that lies on a face is not half hidden by it.
			polygonOffset: true,
			polygonOffsetFactor: 1,
			polygonOffsetUnits: 1
		});
		const mesh = new three.Mesh(geometry, material);
		mesh.frustumCulled = false;
		this.scene.add(mesh);
		const edges = source.edges.length >= 6 ? this.lines(source.edges, this.edgeMaterial, 1) : undefined;
		return { mesh, edges, marked, source };
	}

	/** Line pieces drawn with a width in pixels of the view; a body before a line hides it. */
	private lines(pieces: Float32Array, material: LineMaterial, order: number): LineSegments2 {
		const geometry = new this.three.LineSegmentsGeometry();
		geometry.setPositions(pieces);
		const lines = new this.three.LineSegments2(geometry, material);
		lines.frustumCulled = false;
		lines.renderOrder = order;
		this.scene.add(lines);
		return lines;
	}

	/** The edges of each body in the colour of a problem or in their own. */
	private applyProblemBodies(): void {
		this.bodies.forEach((body, index) => {
			if (body?.edges) {
				body.edges.material = this.problemBodies.has(index) ? this.problemEdgeMaterial : this.edgeMaterial;
			}
		});
	}

	private applyMark(): void {
		if (this.strongEdges) {
			this.scene.remove(this.strongEdges);
			this.strongEdges.geometry.dispose();
			this.strongEdges = undefined;
		}
		const mark = this.mark;
		this.bodies.forEach((body, index) => {
			if (!body) {
				return;
			}
			const faces = mark && mark.body === index ? new Set(mark.faces) : undefined;
			const { triangles, triangleFaces } = body.source;
			body.marked.fill(0);
			if (faces && faces.size > 0) {
				for (let t = 0; t + 2 < triangles.length; t += 3) {
					if (faces.has(triangleFaces[t / 3])) {
						body.marked[triangles[t]] = body.marked[triangles[t + 1]] = body.marked[triangles[t + 2]] = 1;
					}
				}
			}
			body.mesh.geometry.getAttribute('marked').needsUpdate = true;
		});
		if (mark && mark.lines.length >= 6) {
			// After the edges, which lie in the same places: the stronger line is the one that shows.
			this.strongEdges = this.lines(mark.lines, this.strongEdgeMaterial, 2);
		}
	}

	private clearBodies(): void {
		for (const body of this.bodies) {
			if (!body) {
				continue;
			}
			this.scene.remove(body.mesh);
			body.mesh.geometry.dispose();
			body.mesh.material.dispose();
			if (body.edges) {
				this.scene.remove(body.edges);
				body.edges.geometry.dispose();
			}
		}
		this.bodies = [];
	}
}
