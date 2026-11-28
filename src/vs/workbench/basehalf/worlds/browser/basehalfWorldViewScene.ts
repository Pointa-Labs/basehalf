/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IDisposable } from '../../../../base/common/lifecycle.js';
import { BaseHalfWorldVec3 } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { BASEHALF_WORLD_PICTURE_EDGE } from '../../../../platform/basehalfWorlds/common/basehalfWorldMeshFiles.js';
import { BASEHALF_WORLD_EDGE_WIDTH, BASEHALF_WORLD_LIGHT, BaseHalfWorldColor, IBaseHalfWorldMesh } from '../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';
import type { BufferGeometry, InterleavedBufferAttribute, Mesh, OrthographicCamera, Scene, ShaderMaterial, WebGLRenderer } from 'three';
import type { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import type { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { baseHalfWorldLookAxes, IBaseHalfWorldLook, IBaseHalfWorldViewSize } from '../common/basehalfWorldLook.js';
import { BASEHALF_WORLD_AXES, BaseHalfWorldAxis, baseHalfWorldArrows } from '../common/basehalfWorldMove.js';
import { IBaseHalfWorldViewVendor } from './basehalfWorldViewVendor.js';

/** A body as the view draws it: its triangles and edges, and its colour as red, green, and blue from 0 to 255. */
export interface IBaseHalfWorldSceneBody {
	readonly mesh: IBaseHalfWorldMesh;
	readonly color: BaseHalfWorldColor;
	/** The colour of each face that has one of its own, by the face's place in the body's faces. */
	readonly faceColors?: readonly (BaseHalfWorldColor | undefined)[];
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
	/** The space two objects share: its lines, and its faces half as strong. */
	readonly problem: readonly [number, number, number];
	/** The arrows that move an object, along `x`, `y`, and `z`. */
	readonly axes: readonly [readonly [number, number, number], readonly [number, number, number], readonly [number, number, number]];
	/** The rim around an arrow, which keeps it apart from a body or a tint of its own colour. */
	readonly axisRim: readonly [number, number, number];
}

/** The arrows of the selected object. */
export interface IBaseHalfWorldSceneArrows {
	/** Where the arrows begin: the middle of the object's box, in millimetres. */
	readonly origin: BaseHalfWorldVec3;
	/** The one arrow that is drawn while it is dragged; all three otherwise. */
	readonly only?: BaseHalfWorldAxis;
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
	/**
	 * The spaces that pairs of objects share (worlds, "Where objects share
	 * space"): each is drawn in the colour of a problem, half transparent,
	 * over the bodies and through them, with its edges.
	 */
	setSharedSpaces(spaces: readonly IBaseHalfWorldMesh[]): void;
	/**
	 * Draws a body away from where it was built, with the lines around it,
	 * while a hand moves it; nothing puts it back. New bodies stand where
	 * they were built.
	 */
	setBodyOffset(body: number, offset: BaseHalfWorldVec3 | undefined): void;
	/** The arrows that move the selected object, over everything else and as large at every zoom; nothing for none. */
	setArrows(arrows: IBaseHalfWorldSceneArrows | undefined): void;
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
attribute vec3 paint;
varying vec3 vNormal;
varying vec3 vPaint;
varying float vMarked;
void main() {
	vNormal = normalMatrix * normal;
	vPaint = paint;
	vMarked = marked;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const BODY_FRAGMENT_SHADER = `
uniform vec4 tint;
uniform vec3 light;
uniform float ambient;
varying vec3 vNormal;
varying vec3 vPaint;
varying float vMarked;
void main() {
	vec3 normal = normalize(vNormal);
	// A face seen from behind, of an open or a cut body, is lit as its other side.
	if (normal.z < 0.0) {
		normal = -normal;
	}
	float lit = ambient + (1.0 - ambient) * max(0.0, dot(normal, light));
	vec3 color = mix(vPaint * lit, tint.rgb, tint.a * step(0.5, vMarked));
	gl_FragColor = vec4(color, 1.0);
}`;

// What BaseHalf draws over a world in one colour: the space two objects share, and the head of an arrow.
const FLAT_VERTEX_SHADER = `
void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const FLAT_FRAGMENT_SHADER = `
uniform vec4 paint;
void main() {
	gl_FragColor = paint;
}`;

/** How much of the colour of a problem covers what is behind the space two objects share. */
const SHARED_SPACE_COVER = 0.5;
/** How wide the line of an arrow is, in pixels of the view, and how wide the rim on each side of it. */
const ARROW_WIDTH = 2.5;
const ARROW_RIM = 1.25;

/** How much wider than an edge the lines around what is selected are. */
const STRONG_EDGE_WIDTH = BASEHALF_WORLD_EDGE_WIDTH * 2;
/** The colour space the colours of a world are written in, as the renderer names it. */
const SRGB = 'srgb';

/** A space two objects share, as it is drawn: its faces once, where they are nearest to the eye, and its edges. */
interface IDrawnSpace {
	readonly geometry: BufferGeometry;
	readonly depth: Mesh<BufferGeometry, ShaderMaterial>;
	readonly faces: Mesh<BufferGeometry, ShaderMaterial>;
	readonly edges: LineSegments2 | undefined;
}

/** An arrow as it is drawn: its line and its head, which are placed anew for each look. */
interface IDrawnArrow {
	/** The rim: the line and the three sides of the head, wider and under them. */
	readonly rim: LineSegments2;
	readonly line: LineSegments2;
	readonly lineMaterial: LineMaterial;
	readonly head: Mesh<BufferGeometry, ShaderMaterial>;
	readonly corners: Float32Array;
}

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
	/** What is drawn after the bodies, each with nothing of what was drawn before hiding it. */
	private readonly sharedScene: Scene;
	private readonly arrowScene: Scene;
	private readonly sharedEdgeMaterial: LineMaterial;
	private readonly sharedDepthMaterial: ShaderMaterial;
	private readonly sharedFaceMaterial: ShaderMaterial;
	private readonly arrowRimMaterial: LineMaterial;
	private readonly light: readonly [number, number, number];
	private bodies: (IDrawnBody | undefined)[] = [];
	private spaces: IDrawnSpace[] = [];
	private drawnArrows: IDrawnArrow[] | undefined;
	private arrows: IBaseHalfWorldSceneArrows | undefined;
	private readonly offsets = new Map<number, BaseHalfWorldVec3>();
	private strongEdges: LineSegments2 | undefined;
	private mark: IBaseHalfWorldSceneMark | undefined;
	private colors: IBaseHalfWorldSceneColors = { tint: [0, 0, 0, 0], strongEdge: [0, 0, 0], problem: [0, 0, 0], axes: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], axisRim: [0, 0, 0] };
	private size: IBaseHalfWorldViewSize = { width: 0, height: 0 };

	constructor(private readonly three: IBaseHalfWorldViewVendor) {
		// What is behind the world is Card Detail's own background: the picture is clear there.
		this.renderer = new three.WebGLRenderer({ antialias: true, alpha: true });
		this.renderer.setClearAlpha(0);
		// One picture is three drawings, one over the other: it is cleared once, before the first.
		this.renderer.autoClear = false;
		this.element = this.renderer.domElement;
		this.scene = new three.Scene();
		this.sharedScene = new three.Scene();
		this.arrowScene = new three.Scene();
		this.camera = new three.OrthographicCamera();
		// The light in the eye's own directions: to the right, up, and towards the eye.
		const size = Math.hypot(BASEHALF_WORLD_LIGHT.right, BASEHALF_WORLD_LIGHT.up, 1);
		this.light = [BASEHALF_WORLD_LIGHT.right / size, BASEHALF_WORLD_LIGHT.up / size, 1 / size];
		this.edgeMaterial = new three.LineMaterial({ linewidth: BASEHALF_WORLD_EDGE_WIDTH });
		this.edgeMaterial.color.setRGB(BASEHALF_WORLD_PICTURE_EDGE[0] / 255, BASEHALF_WORLD_PICTURE_EDGE[1] / 255, BASEHALF_WORLD_PICTURE_EDGE[2] / 255, SRGB);
		// The stronger lines stand a little forward: they follow the triangles of a face, which leave the body's
		// own edge by a hair here and there, and would show in dashes where the edge's line came before them.
		this.strongEdgeMaterial = new three.LineMaterial({ linewidth: STRONG_EDGE_WIDTH, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
		// The space two objects share is drawn after the bodies, which do not hide it. Its faces are drawn once for
		// each point of the view, the nearest to the eye: first only how far they are, then their colour where they
		// are that far, so that the space is as strong everywhere however many of its faces lie behind each other.
		const back = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: three.DoubleSide };
		this.sharedDepthMaterial = new three.ShaderMaterial({ vertexShader: FLAT_VERTEX_SHADER, fragmentShader: FLAT_FRAGMENT_SHADER, uniforms: { paint: { value: [0, 0, 0, 0] } }, colorWrite: false, ...back });
		this.sharedFaceMaterial = new three.ShaderMaterial({ vertexShader: FLAT_VERTEX_SHADER, fragmentShader: FLAT_FRAGMENT_SHADER, uniforms: { paint: { value: [0, 0, 0, SHARED_SPACE_COVER] } }, transparent: true, depthWrite: false, ...back });
		this.sharedEdgeMaterial = new three.LineMaterial({ linewidth: STRONG_EDGE_WIDTH, transparent: true });
		// Nothing hides an arrow: it is drawn over the bodies, the shared space, and the lines.
		this.arrowRimMaterial = new three.LineMaterial({ linewidth: ARROW_WIDTH + 2 * ARROW_RIM, depthTest: false, transparent: true });
	}

	setBodies(bodies: readonly (IBaseHalfWorldSceneBody | undefined)[]): void {
		this.clearBodies();
		this.offsets.clear();
		this.bodies = bodies.map(body => body ? this.drawnBody(body) : undefined);
		this.applyMark();
	}

	setSharedSpaces(spaces: readonly IBaseHalfWorldMesh[]): void {
		this.clearSpaces();
		const three = this.three;
		this.spaces = spaces.map(space => {
			const geometry = new three.BufferGeometry();
			geometry.setAttribute('position', new three.BufferAttribute(space.positions, 3));
			geometry.setIndex(new three.BufferAttribute(space.triangles, 1));
			const depth = new three.Mesh(geometry, this.sharedDepthMaterial);
			const faces = new three.Mesh(geometry, this.sharedFaceMaterial);
			depth.frustumCulled = faces.frustumCulled = false;
			faces.renderOrder = 1;
			this.sharedScene.add(depth, faces);
			const edges = space.edges.length >= 6 ? this.lines(space.edges, this.sharedEdgeMaterial, 2, this.sharedScene) : undefined;
			return { geometry, depth, faces, edges };
		});
	}

	setBodyOffset(body: number, offset: BaseHalfWorldVec3 | undefined): void {
		if (offset) {
			this.offsets.set(body, offset);
		} else {
			this.offsets.delete(body);
		}
		this.applyOffsets();
	}

	setArrows(arrows: IBaseHalfWorldSceneArrows | undefined): void {
		this.arrows = arrows;
	}

	setMark(mark: IBaseHalfWorldSceneMark | undefined): void {
		this.mark = mark;
		this.applyMark();
	}

	setColors(colors: IBaseHalfWorldSceneColors): void {
		this.colors = colors;
		this.strongEdgeMaterial.color.setRGB(colors.strongEdge[0], colors.strongEdge[1], colors.strongEdge[2], SRGB);
		this.sharedEdgeMaterial.color.setRGB(colors.problem[0], colors.problem[1], colors.problem[2], SRGB);
		this.sharedFaceMaterial.uniforms.paint.value.splice(0, 3, ...colors.problem);
		this.arrowRimMaterial.color.setRGB(colors.axisRim[0], colors.axisRim[1], colors.axisRim[2], SRGB);
		for (const body of this.bodies) {
			body?.mesh.material.uniforms.tint.value.splice(0, 4, ...colors.tint);
		}
		this.drawnArrows?.forEach((arrow, axis) => this.paintArrow(arrow, colors.axes[axis]));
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
		this.renderer.clear();
		this.renderer.render(this.scene, camera);
		if (this.spaces.length > 0) {
			// What the bodies hid is forgotten: the shared space shows through them.
			this.renderer.clearDepth();
			this.renderer.render(this.sharedScene, camera);
		}
		if (this.placeArrows(look)) {
			this.renderer.render(this.arrowScene, camera);
		}
	}

	dispose(): void {
		this.clearBodies();
		this.clearSpaces();
		for (const arrow of this.drawnArrows ?? []) {
			arrow.rim.geometry.dispose();
			arrow.line.geometry.dispose();
			arrow.lineMaterial.dispose();
			arrow.head.geometry.dispose();
			arrow.head.material.dispose();
		}
		this.drawnArrows = undefined;
		this.edgeMaterial.dispose();
		this.strongEdgeMaterial.dispose();
		this.sharedEdgeMaterial.dispose();
		this.sharedDepthMaterial.dispose();
		this.sharedFaceMaterial.dispose();
		this.arrowRimMaterial.dispose();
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
		// The colour of each corner: the body's, or that of its face where the face has one. A corner belongs to one face.
		const paint = new Float32Array(source.positions.length);
		for (let corner = 0; corner < paint.length; corner += 3) {
			paint[corner] = body.color[0] / 255; paint[corner + 1] = body.color[1] / 255; paint[corner + 2] = body.color[2] / 255;
		}
		if (body.faceColors) {
			for (let triangle = 0; triangle < source.triangleFaces.length; triangle++) {
				const own = body.faceColors[source.triangleFaces[triangle]];
				if (own) {
					for (let i = 0; i < 3; i++) {
						paint.set([own[0] / 255, own[1] / 255, own[2] / 255], source.triangles[triangle * 3 + i] * 3);
					}
				}
			}
		}
		geometry.setAttribute('paint', new three.BufferAttribute(paint, 3));
		geometry.setIndex(new three.BufferAttribute(source.triangles, 1));
		const material = new three.ShaderMaterial({
			vertexShader: BODY_VERTEX_SHADER,
			fragmentShader: BODY_FRAGMENT_SHADER,
			uniforms: {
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
	private lines(pieces: Float32Array, material: LineMaterial, order: number, scene: Scene = this.scene): LineSegments2 {
		const geometry = new this.three.LineSegmentsGeometry();
		geometry.setPositions(pieces);
		const lines = new this.three.LineSegments2(geometry, material);
		lines.frustumCulled = false;
		lines.renderOrder = order;
		scene.add(lines);
		return lines;
	}

	/** Each body where a hand has moved it, with the lines around it when it is the one selected. */
	private applyOffsets(): void {
		this.bodies.forEach((body, index) => {
			const [x, y, z] = this.offsets.get(index) ?? [0, 0, 0];
			body?.mesh.position.set(x, y, z);
			body?.edges?.position.set(x, y, z);
		});
		const [x, y, z] = (this.mark ? this.offsets.get(this.mark.body) : undefined) ?? [0, 0, 0];
		this.strongEdges?.position.set(x, y, z);
	}

	/**
	 * Places the arrows for a look: their length in the world is the one that
	 * gives them their size in the view at the look's zoom. Answers whether
	 * there is an arrow to draw.
	 */
	private placeArrows(look: IBaseHalfWorldLook): boolean {
		const wanted = this.arrows;
		if (!wanted) {
			return false;
		}
		const drawn = this.drawnArrows ??= BASEHALF_WORLD_AXES.map(axis => this.drawnArrow(this.colors.axes[axis]));
		const placed = baseHalfWorldArrows(look, wanted.origin);
		let any = false;
		drawn.forEach((arrow, axis) => {
			const place = wanted.only === undefined || wanted.only === axis ? placed.find(candidate => candidate.axis === axis) : undefined;
			arrow.rim.visible = arrow.line.visible = arrow.head.visible = !!place;
			if (!place) {
				return;
			}
			any = true;
			// The line ends inside the head, whose point is the end of the arrow.
			const neck = [(place.head[0][0] + place.head[1][0]) / 2, (place.head[0][1] + place.head[1][1]) / 2, (place.head[0][2] + place.head[1][2]) / 2];
			this.moveLines(arrow.line, [...place.from, ...neck]);
			this.moveLines(arrow.rim, [...place.from, ...neck, ...place.to, ...place.head[0], ...place.head[0], ...place.head[1], ...place.head[1], ...place.to]);
			arrow.corners.set([...place.to, ...place.head[0], ...place.head[1]]);
			arrow.head.geometry.getAttribute('position').needsUpdate = true;
		});
		return any;
	}

	/**
	 * Puts line pieces that are drawn already at other places, in the numbers
	 * they have: an arrow is placed anew for every picture, and new numbers
	 * each time would be kept by the graphics card until the view closes.
	 */
	private moveLines(lines: LineSegments2, pieces: readonly number[]): void {
		// Both ends of every piece are read from one list of numbers.
		const ends = (lines.geometry.getAttribute('instanceStart') as InterleavedBufferAttribute).data;
		ends.array.set(pieces);
		ends.needsUpdate = true;
	}

	private drawnArrow(color: readonly [number, number, number]): IDrawnArrow {
		const three = this.three;
		const rim = this.lines(new Float32Array(24), this.arrowRimMaterial, 0, this.arrowScene);
		const lineMaterial = new three.LineMaterial({ linewidth: ARROW_WIDTH, depthTest: false, transparent: true });
		const line = this.lines(new Float32Array(6), lineMaterial, 1, this.arrowScene);
		const corners = new Float32Array(9);
		const geometry = new three.BufferGeometry();
		geometry.setAttribute('position', new three.BufferAttribute(corners, 3));
		const head = new three.Mesh(geometry, new three.ShaderMaterial({
			vertexShader: FLAT_VERTEX_SHADER,
			fragmentShader: FLAT_FRAGMENT_SHADER,
			uniforms: { paint: { value: [0, 0, 0, 1] } },
			side: three.DoubleSide,
			depthTest: false,
			transparent: true
		}));
		head.frustumCulled = false;
		head.renderOrder = 2;
		this.arrowScene.add(head);
		const arrow = { rim, line, lineMaterial, head, corners };
		this.paintArrow(arrow, color);
		return arrow;
	}

	private paintArrow(arrow: IDrawnArrow, color: readonly [number, number, number]): void {
		arrow.lineMaterial.color.setRGB(color[0], color[1], color[2], SRGB);
		arrow.head.material.uniforms.paint.value.splice(0, 3, ...color);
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
		this.applyOffsets();
	}

	private clearSpaces(): void {
		for (const space of this.spaces) {
			this.sharedScene.remove(space.depth, space.faces);
			space.geometry.dispose();
			if (space.edges) {
				this.sharedScene.remove(space.edges);
				space.edges.geometry.dispose();
			}
		}
		this.spaces = [];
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
