/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IDisposable } from '../../../../base/common/lifecycle.js';
import { BaseHalfWorldVec3 } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { BASEHALF_WORLD_PICTURE_EDGE } from '../../../../platform/basehalfWorlds/common/basehalfWorldMeshFiles.js';
import { BASEHALF_WORLD_EDGE_WIDTH, BASEHALF_WORLD_LIGHT, BaseHalfWorldColor, IBaseHalfWorldMesh } from '../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';
import type { BufferGeometry, DataTexture, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, Object3D, OrthographicCamera, Plane, Scene, ShaderMaterial, WebGLRenderer } from 'three';
import type { IBaseHalfBoardShownDisplay } from '../../boards/common/basehalfBoardDisplays.js';
import type { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import type { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { BaseHalfWorldMatrix } from '../common/basehalfWorldJoints.js';
import { BaseHalfWorldBodyLook, baseHalfWorldSectionSide, IBaseHalfWorldBox } from '../common/basehalfWorldLooking.js';
import { baseHalfWorldLookAxes, IBaseHalfWorldLook, IBaseHalfWorldViewSize } from '../common/basehalfWorldLook.js';
import { BASEHALF_WORLD_AXES, BaseHalfWorldAxis, baseHalfWorldArrows } from '../common/basehalfWorldMove.js';
import { BASEHALF_WORLD_TRAIL_LEAST_PIXELS, BASEHALF_WORLD_TRAIL_WIDTH } from '../common/basehalfWorldRunTrails.js';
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

/** A section of the world (docs/specs/worlds.md, "Looking inside"): the plane, and the bodies whose cut is filled. */
export interface IBaseHalfWorldSceneSection {
	readonly axis: 0 | 1 | 2;
	readonly at: number;
	/** By the place of the body: whether its cut is filled, as a closed body that is not seen through is. */
	readonly filled: readonly boolean[];
	/** The box of every body where it is shown, which the fill of a cut lies within. */
	readonly box: IBaseHalfWorldBox;
}

/**
 * A light of a board that a run lights (docs/specs/world-running.md, "A run
 * in the world view", "A light"): faces of a body drawn in the light's colour
 * at a strength, and a glow around the middle of the light's part. The faces
 * of a light's part on a board give the board view's warm white; a lamp of
 * the world, an object that shows a board's light, gives its own colour.
 */
export interface IBaseHalfWorldSceneLight {
	/** The body, by its place in the list, and the faces that give light, by their places in the body's faces. */
	readonly body: number;
	readonly faces: readonly number[];
	/** From 0 to 1. */
	readonly strength: number;
	/** The middle of what gives light where it was built, and how far its corners reach from it, in millimetres. */
	readonly middle: BaseHalfWorldVec3;
	readonly reach: number;
	/** Whether it gives light in its body's own colour, at its full brightness, as a lamp of the world does. */
	readonly own?: boolean;
}

/**
 * A trail that a run draws (docs/specs/world-running.md, "A run in the world
 * view", "A trail", D189): a tube along the polylines of its points.
 */
export interface IBaseHalfWorldSceneTrail {
	/** Four numbers a point, x, y, z, and 1 where it begins a polyline, the point after the last beginning one: the scene draws from these numbers as they are. */
	readonly points: Float32Array;
	/** The points drawn. */
	readonly count: number;
	/** The first point that changed since the scene was last told of these numbers: it takes them again from there on. */
	readonly changed: number;
	readonly color: BaseHalfWorldColor;
	/** For a trail made on an object, whose points are in that object's own coordinates: the placement of the object where it is shown, which the trail is drawn through (D190). */
	readonly place?: BaseHalfWorldMatrix;
}

/** An object drawn by how hot its body is (D189): the body by its place, and how far it is drawn toward the colour of heat, from 0 to 1. */
export interface IBaseHalfWorldSceneHeat {
	readonly body: number;
	readonly share: number;
}

/** The arrows of the selected object. */
export interface IBaseHalfWorldSceneArrows {
	/** Where the arrows begin: the middle of the object's box, in millimetres. */
	readonly origin: BaseHalfWorldVec3;
	/** The one arrow that is drawn while it is dragged; all three otherwise. */
	readonly only?: BaseHalfWorldAxis;
}

/**
 * A display's panel on a face of a body while a world runs
 * (docs/specs/world-running.md, "A run in the world view", D207): its top
 * left, top right, and bottom left corners where the world is drawn from its
 * file, in millimetres, which move with its body, and what it shows.
 */
export interface IBaseHalfWorldSceneDisplay {
	readonly body: number;
	readonly corners: readonly [BaseHalfWorldVec3, BaseHalfWorldVec3, BaseHalfWorldVec3];
	readonly shown: IBaseHalfBoardShownDisplay;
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
	/**
	 * How each body is moved from where it was built, by its place, for a
	 * pose of the joints (docs/specs/worlds.md, "Joints in the view"): its
	 * triangles and its lines are drawn turned and moved so, and nothing is
	 * built. New bodies stand where they were built.
	 */
	setBodyMoves(moves: readonly (BaseHalfWorldMatrix | undefined)[]): void;
	/** How each body is drawn, by its place: as it is, seen through, or not at all (docs/specs/worlds.md, "Looking inside"). New bodies are drawn as they are. */
	setBodyLooks(looks: readonly BaseHalfWorldBodyLook[]): void;
	/** The section that cuts every body, or nothing. The side of the plane towards the eye is taken away, whichever side that is when the world is drawn. */
	setSection(section: IBaseHalfWorldSceneSection | undefined): void;
	/** The line of a least gap, between its two points, over the bodies; nothing for none. */
	setGapLine(line: { readonly from: BaseHalfWorldVec3; readonly to: BaseHalfWorldVec3 } | undefined): void;
	/** The lights a run lights, in place of those before; they stay on the bodies of the same places when the bodies are set anew. */
	setLights(lights: readonly IBaseHalfWorldSceneLight[]): void;
	/**
	 * Whether the middle of each light is seen from the eye, by the light's
	 * place in the lights: the glow of one that is seen is drawn over what
	 * stands around it, as the glow of a light spreads in an eye or a camera,
	 * and that of one that something hides is not drawn. A light not told is
	 * seen.
	 */
	setGlowsSeen(seen: readonly boolean[]): void;
	/** The body of a control that is held, drawn darker; nothing for none. It stays held when the bodies are set anew. */
	setPressed(body: number | undefined): void;
	/** The objects drawn by how hot their bodies are, the others in their own colour; they stay on the bodies of the same places when the bodies are set anew (D189). */
	setHeats(heats: readonly IBaseHalfWorldSceneHeat[]): void;
	/** The trails a run draws, in place of those before (D189): each from its numbers, of which the scene takes again only those that changed. */
	setTrails(trails: readonly IBaseHalfWorldSceneTrail[]): void;
	/** The displays a run draws on faces of bodies, in place of those before (D207): each panel's picture is taken again only where what it shows changed. */
	setDisplays(displays: readonly IBaseHalfWorldSceneDisplay[]): void;
	setColors(colors: IBaseHalfWorldSceneColors): void;
	/** The size of the view in its own pixels, and how many pixels of the device one of them is. */
	setSize(size: IBaseHalfWorldViewSize, pixelRatio: number): void;
	/** Draws the bodies as a look sees them. `reach` is how far a body can be from the middle of the view. */
	draw(look: IBaseHalfWorldLook, reach: number): void;
}

/**
 * A lit light (docs/specs/world-running.md, "A run in the world view", "A
 * light"): the warm white of the board view's light, the same under every
 * theme; its glow reaches twice as far as the part does from its middle and
 * never less than so many pixels, and is this strong at its middle and half
 * that at the part's reach, as the board view's glow.
 */
const GLOW_COLOR: readonly [number, number, number] = [255, 242, 196];
const GLOW_REACH = 2;
const GLOW_MIN_PIXELS = 12;
const GLOW_OPACITY = 0.7;
/** Where the glows are drawn: after the bodies and their lines, before the fills of a section, over which nothing hides them. */
const GLOW_ORDER = 5;
/** A control that is held is drawn at this share of its colour, as a key pressed in stands in its own shadow. */
const PRESSED_TONE = 0.7;
/**
 * The colour of heat (docs/specs/world-running.md, "A run in the world
 * view", D189): an object that shows a body is drawn toward it by how near
 * the body is to the most it takes, the same under every theme.
 */
const HEAT_COLOR: readonly [number, number, number] = [0xff, 0x48, 0x14];
/** Where a trail is drawn: after the bodies and their lines, before the glows. */
const TRAIL_ORDER = 3;

// A corner's colour is its body's colour by how much light its side gets: the light of the
// picture on the card, which follows the eye, and light from everywhere under it, so that no
// face is black. The mesh gives a direction for each corner and shares no corner between two
// faces, so a round face is lit smoothly and the line between two faces is sharp.
// A body is cut by the plane of a section where there is one: what lies on the side towards the eye is not drawn.
// A corner of a light's face that a run lights is the light's own colour at the light's strength, and not shaded, since it
// gives light; a body of a control that is held is drawn darker.
const BODY_VERTEX_SHADER = `
#include <clipping_planes_pars_vertex>
attribute float marked;
attribute float glow;
attribute vec3 paint;
varying vec3 vNormal;
varying vec3 vPaint;
varying float vMarked;
varying float vGlow;
void main() {
	vNormal = normalMatrix * normal;
	vPaint = paint;
	vMarked = marked;
	vGlow = glow;
	vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
	gl_Position = projectionMatrix * mvPosition;
	#include <clipping_planes_vertex>
}`;
const BODY_FRAGMENT_SHADER = `
#include <clipping_planes_pars_fragment>
uniform vec4 tint;
uniform vec3 light;
uniform float ambient;
uniform float strength;
uniform vec3 glowColor;
uniform float glowOwn;
uniform float pressed;
uniform float heat;
uniform vec3 heatColor;
varying vec3 vNormal;
varying vec3 vPaint;
varying float vMarked;
varying float vGlow;
void main() {
	#include <clipping_planes_fragment>
	vec3 normal = normalize(vNormal);
	// A face seen from behind, of an open or a cut body, is lit as its other side.
	if (normal.z < 0.0) {
		normal = -normal;
	}
	float lit = ambient + (1.0 - ambient) * max(0.0, dot(normal, light));
	// An object that shows a body is drawn toward the colour of heat by how hot the body is, before the light shades it.
	vec3 color = mix(mix(vPaint, heatColor, heat) * lit, tint.rgb, tint.a * step(0.5, vMarked));
	color *= 1.0 - (1.0 - ${PRESSED_TONE.toFixed(2)}) * pressed;
	// A lamp of the world gives light in its own colour at its full brightness; a black one in the warm white.
	float peak = max(max(vPaint.r, vPaint.g), vPaint.b);
	vec3 own = peak > 0.04 ? vPaint / peak : glowColor;
	color = mix(color, mix(glowColor, own, glowOwn), vGlow);
	gl_FragColor = vec4(color, strength);
}`;
// Where the plane of a section lies inside a body is counted by turning over a bit of the stencil for each face the
// eye's line crosses beyond the plane: an odd number of crossings leaves it set, and the fill is drawn there.
const COUNT_VERTEX_SHADER = `
#include <clipping_planes_pars_vertex>
void main() {
	vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
	gl_Position = projectionMatrix * mvPosition;
	#include <clipping_planes_vertex>
}`;
const COUNT_FRAGMENT_SHADER = `
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	gl_FragColor = vec4(0.0);
}`;

// The glow around a light that a run lights: a disc that faces the eye, about the middle of the light's part, strongest at
// its middle, half that at the part's reach, and nothing at its rim. It is drawn over what stands around the light where
// the light is seen, and not at all where something hides it; a section cuts it as it cuts the bodies.
const GLOW_VERTEX_SHADER = `
#include <clipping_planes_pars_vertex>
uniform vec3 center;
uniform float radius;
varying vec2 vAt;
void main() {
	vAt = position.xy;
	vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
	vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
	vec4 mvPosition = viewMatrix * vec4(center + (right * position.x + up * position.y) * radius, 1.0);
	gl_Position = projectionMatrix * mvPosition;
	#include <clipping_planes_vertex>
}`;
const GLOW_FRAGMENT_SHADER = `
#include <clipping_planes_pars_fragment>
uniform vec3 glowColor;
uniform float strength;
uniform float ratio;
varying vec2 vAt;
void main() {
	#include <clipping_planes_fragment>
	float d = length(vAt);
	if (d >= 1.0) {
		discard;
	}
	float a = d < ratio ? mix(${GLOW_OPACITY.toFixed(2)}, ${(GLOW_OPACITY / 2).toFixed(2)}, d / ratio) : mix(${(GLOW_OPACITY / 2).toFixed(2)}, 0.0, (d - ratio) / max(0.0001, 1.0 - ratio));
	gl_FragColor = vec4(glowColor, a * strength);
}`;

// A trail that a run draws (D189): each piece of its polylines is a square that faces the eye, over the piece and as wide as
// the tube, and the tube, a cylinder with a ball at each end, is found in it where the eye's line meets it: in a parallel
// view every line of the eye runs along -z of the view. Its depth is written where the line meets it, so that a body
// before it hides it and its layers stand out of one another; it is lit as a body is. A point that begins a polyline ends
// the piece before it: a polyline of one point is a ball.
const TRAIL_VERTEX_SHADER = `
#include <clipping_planes_pars_vertex>
attribute vec4 instanceStart;
attribute vec4 instanceEnd;
uniform float radius;
varying vec3 vFrom;
varying vec3 vTo;
varying vec2 vAt;
varying float vTop;
void main() {
	vec3 from = (modelViewMatrix * vec4(instanceStart.xyz, 1.0)).xyz;
	vec3 to = (modelViewMatrix * vec4(instanceEnd.xyz, 1.0)).xyz;
	if (instanceEnd.w > 0.5) {
		if (instanceStart.w < 0.5) {
			gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
			return;
		}
		to = from;
	}
	vec2 way = to.xy - from.xy;
	float length2 = dot(way, way);
	vec2 along = length2 > 1e-12 ? way * inversesqrt(length2) : vec2(1.0, 0.0);
	vec2 across = vec2(-along.y, along.x);
	vec2 at = (position.x < 0.0 ? from.xy : to.xy) + (along * position.x + across * position.y) * radius;
	vFrom = from;
	vTo = to;
	vAt = at;
	vTop = max(from.z, to.z) + radius;
	vec4 mvPosition = vec4(at, vTop, 1.0);
	gl_Position = projectionMatrix * mvPosition;
	#include <clipping_planes_vertex>
}`;
const TRAIL_FRAGMENT_SHADER = `
#include <clipping_planes_pars_fragment>
uniform mat4 projectionMatrix;
uniform float radius;
uniform vec3 paint;
uniform vec3 light;
uniform float ambient;
varying vec3 vFrom;
varying vec3 vTo;
varying vec2 vAt;
varying float vTop;
// How far along the eye's line, from where it starts, it meets a ball about a point; -1 where it does not.
float ball(vec3 eye, vec3 center) {
	vec3 oc = eye - center;
	float b = -oc.z;
	float h = b * b - (dot(oc, oc) - radius * radius);
	return h < 0.0 ? -1.0 : -b - sqrt(h);
}
void main() {
	vec3 eye = vec3(vAt, vTop + radius);
	float t = 1e30;
	float at = ball(eye, vFrom);
	if (at >= 0.0) {
		t = at;
	}
	at = ball(eye, vTo);
	if (at >= 0.0) {
		t = min(t, at);
	}
	// The side of the cylinder between the two balls.
	vec3 ba = vTo - vFrom;
	float baba = dot(ba, ba);
	if (baba > 1e-12) {
		vec3 oa = eye - vFrom;
		float bard = -ba.z;
		float baoa = dot(ba, oa);
		float a = baba - bard * bard;
		if (a > 1e-9 * baba) {
			float b = baba * -oa.z - baoa * bard;
			float c = baba * dot(oa, oa) - baoa * baoa - radius * radius * baba;
			float h = b * b - a * c;
			if (h >= 0.0) {
				float side = (-b - sqrt(h)) / a;
				float y = baoa + side * bard;
				if (side >= 0.0 && y > 0.0 && y < baba) {
					t = min(t, side);
				}
			}
		}
	}
	if (t > 1e29) {
		discard;
	}
	vec3 hit = eye - vec3(0.0, 0.0, t);
	// The side of the plane of a section towards the eye is taken away, where the tube is met.
	#if NUM_CLIPPING_PLANES > 0
	for (int i = 0; i < NUM_CLIPPING_PLANES; i++) {
		if (dot(-hit, clippingPlanes[i].xyz) > clippingPlanes[i].w) {
			discard;
		}
	}
	#endif
	float k = baba > 1e-12 ? clamp(dot(hit - vFrom, ba) / baba, 0.0, 1.0) : 0.0;
	vec3 normal = (hit - (vFrom + ba * k)) / radius;
	float lit = ambient + (1.0 - ambient) * max(0.0, dot(normal, light));
	gl_FragColor = vec4(paint * lit, 1.0);
	vec4 clip = projectionMatrix * vec4(hit, 1.0);
	gl_FragDepth = clip.z / clip.w * 0.5 + 0.5;
}`;

// What BaseHalf draws over a world in one colour: the space two objects share, and the head of an arrow.
/** A display's panel: its picture, a texel for each pixel, cut by a section as the bodies are (D207). */
const DISPLAY_VERTEX_SHADER = `
#include <clipping_planes_pars_vertex>
varying vec2 vUv;
void main() {
	vUv = uv;
	vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
	gl_Position = projectionMatrix * mvPosition;
	#include <clipping_planes_vertex>
}`;
const DISPLAY_FRAGMENT_SHADER = `
#include <clipping_planes_pars_fragment>
uniform sampler2D panel;
varying vec2 vUv;
void main() {
	#include <clipping_planes_fragment>
	gl_FragColor = texture2D(panel, vUv);
}`;
/** The light of a lit pixel at its full strength: the panel's white, as the board view draws it. */
const PANEL_WHITE: readonly [number, number, number] = [236, 242, 248];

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
/** A body seen through is drawn at a quarter of its strength, and its edges at a third of theirs (docs/specs/worlds.md, "Looking inside"). */
const THROUGH_STRENGTH = 0.25;
const THROUGH_EDGE_STRENGTH = 1 / 3;
/** The fill of a section is the body's colour darkened to this, the tone of the cut faces of the command's picture. */
const SECTION_TONE = 0.62;
/** How far the plane of a section is kept, in millimetres, while there is none: farther than any body. */
const NO_SECTION = 1e12;
/** The line of a least gap and the rim around it, in pixels of the view. */
const GAP_WIDTH = 2;
const GAP_RIM = 1.25;
/** Where the stencil passes and the fills of a section are drawn: after the bodies and their lines, one body after another. */
const SECTION_ORDER = 10;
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
	/** For each corner, whether its face is tinted, and how strongly a light lights it. */
	readonly marked: Float32Array;
	readonly glow: Float32Array;
	readonly source: IBaseHalfWorldMesh;
	readonly color: BaseHalfWorldColor;
	look: BaseHalfWorldBodyLook;
}

/** A trail as it is drawn: the buffer over its numbers, which the graphics card holds, and the instances of its pieces. */
interface IDrawnTrail {
	readonly points: Float32Array;
	readonly buffer: InstancedInterleavedBuffer;
	readonly geometry: InstancedBufferGeometry;
	readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
}

/** A display's panel as the scene draws it, with what it last showed (D207). */
interface IDrawnDisplay {
	readonly key: string;
	readonly body: number;
	readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
	readonly texture: DataTexture;
	shown: IBaseHalfBoardShownDisplay | undefined;
}

/** The fill of a section in one body: the pass that counts where the plane lies inside it, and the fill drawn there. */
interface IDrawnFill {
	/** The body, by its place. */
	readonly body: number;
	readonly count: Mesh<BufferGeometry, ShaderMaterial>;
	readonly fill: Mesh<BufferGeometry, ShaderMaterial>;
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
	private readonly throughEdgeMaterial: LineMaterial;
	private readonly countMaterial: ShaderMaterial;
	private readonly gapMaterial: LineMaterial;
	private readonly gapRimMaterial: LineMaterial;
	private readonly light: readonly [number, number, number];
	/** The plane of a section, which every body, its lines, and the shared space are cut by: far beyond the bodies while there is none. */
	private readonly plane: Plane;
	private bodies: (IDrawnBody | undefined)[] = [];
	private spaces: IDrawnSpace[] = [];
	private drawnArrows: IDrawnArrow[] | undefined;
	private arrows: IBaseHalfWorldSceneArrows | undefined;
	private readonly offsets = new Map<number, BaseHalfWorldVec3>();
	private moves: readonly (BaseHalfWorldMatrix | undefined)[] = [];
	private section: IBaseHalfWorldSceneSection | undefined;
	private fills: IDrawnFill[] = [];
	private gapLine: { readonly rim: LineSegments2; readonly line: LineSegments2 } | undefined;
	private lights: readonly IBaseHalfWorldSceneLight[] = [];
	private glowsSeen: readonly boolean[] = [];
	/** The glows of the lights, one for each light, made as many are needed and kept. */
	private readonly glows: Mesh<BufferGeometry, ShaderMaterial>[] = [];
	private glowGeometry: BufferGeometry | undefined;
	private pressed: number | undefined;
	/** How far each body is drawn toward the colour of heat, by its place. */
	private heats = new Map<number, number>();
	private trails: IDrawnTrail[] = [];
	private displays: IDrawnDisplay[] = [];
	private strongEdges: LineSegments2 | undefined;
	private mark: IBaseHalfWorldSceneMark | undefined;
	private colors: IBaseHalfWorldSceneColors = { tint: [0, 0, 0, 0], strongEdge: [0, 0, 0], problem: [0, 0, 0], axes: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], axisRim: [0, 0, 0] };
	private size: IBaseHalfWorldViewSize = { width: 0, height: 0 };

	constructor(private readonly three: IBaseHalfWorldViewVendor) {
		// What is behind the world is Card Detail's own background: the picture is clear there. The stencil finds where
		// the plane of a section lies inside a body.
		this.renderer = new three.WebGLRenderer({ antialias: true, alpha: true, stencil: true });
		this.renderer.setClearAlpha(0);
		// Each material that is cut by a section says so.
		this.renderer.localClippingEnabled = true;
		this.plane = new three.Plane(new three.Vector3(0, 0, 1), NO_SECTION);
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
		this.edgeMaterial = new three.LineMaterial({ linewidth: BASEHALF_WORLD_EDGE_WIDTH, clippingPlanes: [this.plane] });
		this.edgeMaterial.color.setRGB(BASEHALF_WORLD_PICTURE_EDGE[0] / 255, BASEHALF_WORLD_PICTURE_EDGE[1] / 255, BASEHALF_WORLD_PICTURE_EDGE[2] / 255, SRGB);
		this.throughEdgeMaterial = new three.LineMaterial({ linewidth: BASEHALF_WORLD_EDGE_WIDTH, clippingPlanes: [this.plane], transparent: true, opacity: THROUGH_EDGE_STRENGTH, depthWrite: false });
		this.throughEdgeMaterial.color.copy(this.edgeMaterial.color);
		// Every crossing turns the stencil's bit over, whatever lies before it: the count is of the body alone.
		this.countMaterial = new three.ShaderMaterial({
			vertexShader: COUNT_VERTEX_SHADER, fragmentShader: COUNT_FRAGMENT_SHADER, clipping: true, clippingPlanes: [this.plane],
			side: three.DoubleSide, colorWrite: false, depthWrite: false, depthTest: false,
			stencilWrite: true, stencilFunc: three.AlwaysStencilFunc, stencilFail: three.InvertStencilOp, stencilZFail: three.InvertStencilOp, stencilZPass: three.InvertStencilOp
		});
		this.gapMaterial = new three.LineMaterial({ linewidth: GAP_WIDTH, depthTest: false, transparent: true });
		this.gapRimMaterial = new three.LineMaterial({ linewidth: GAP_WIDTH + 2 * GAP_RIM, depthTest: false, transparent: true });
		// The stronger lines stand a little forward: they follow the triangles of a face, which leave the body's
		// own edge by a hair here and there, and would show in dashes where the edge's line came before them.
		this.strongEdgeMaterial = new three.LineMaterial({ linewidth: STRONG_EDGE_WIDTH, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, clippingPlanes: [this.plane] });
		// The space two objects share is drawn after the bodies, which do not hide it. Its faces are drawn once for
		// each point of the view, the nearest to the eye: first only how far they are, then their colour where they
		// are that far, so that the space is as strong everywhere however many of its faces lie behind each other.
		const back = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: three.DoubleSide, clipping: true, clippingPlanes: [this.plane] };
		this.sharedDepthMaterial = new three.ShaderMaterial({ vertexShader: FLAT_VERTEX_SHADER, fragmentShader: FLAT_FRAGMENT_SHADER, uniforms: { paint: { value: [0, 0, 0, 0] } }, colorWrite: false, ...back });
		this.sharedFaceMaterial = new three.ShaderMaterial({ vertexShader: FLAT_VERTEX_SHADER, fragmentShader: FLAT_FRAGMENT_SHADER, uniforms: { paint: { value: [0, 0, 0, SHARED_SPACE_COVER] } }, transparent: true, depthWrite: false, ...back });
		this.sharedEdgeMaterial = new three.LineMaterial({ linewidth: STRONG_EDGE_WIDTH, transparent: true, clippingPlanes: [this.plane] });
		// Nothing hides an arrow: it is drawn over the bodies, the shared space, and the lines.
		this.arrowRimMaterial = new three.LineMaterial({ linewidth: ARROW_WIDTH + 2 * ARROW_RIM, depthTest: false, transparent: true });
	}

	setBodies(bodies: readonly (IBaseHalfWorldSceneBody | undefined)[]): void {
		this.clearBodies();
		this.offsets.clear();
		this.moves = [];
		this.bodies = bodies.map(body => body ? this.drawnBody(body) : undefined);
		this.applyMark();
		this.applyFills();
		this.applyLights();
		this.applyPressed();
		this.applyHeats();
	}

	setHeats(heats: readonly IBaseHalfWorldSceneHeat[]): void {
		this.heats = new Map(heats.map(heat => [heat.body, heat.share]));
		this.applyHeats();
	}

	setTrails(trails: readonly IBaseHalfWorldSceneTrail[]): void {
		const drawn: IDrawnTrail[] = [];
		for (const trail of trails) {
			const known = this.trails.find(each => each.points === trail.points);
			const shown = known ?? this.drawnTrail(trail.points);
			// The graphics card takes the numbers that changed, and keeps the others: a trail that grows costs what it grew by.
			const until = trail.count + 1;
			if (known && trail.changed < until) {
				shown.buffer.addUpdateRange(trail.changed * 4, (until - trail.changed) * 4);
				shown.buffer.needsUpdate = true;
			}
			shown.geometry.instanceCount = trail.count;
			shown.mesh.visible = trail.count > 0;
			shown.mesh.material.uniforms.paint.value = trail.color.map(part => part / 255);
			// A trail made on an object is drawn where the object stands, through its placement (D190).
			const place = trail.place;
			shown.mesh.matrixAutoUpdate = false;
			if (place) {
				shown.mesh.matrix.set(place[0], place[1], place[2], place[3], place[4], place[5], place[6], place[7], place[8], place[9], place[10], place[11], 0, 0, 0, 1);
			} else {
				shown.mesh.matrix.identity();
			}
			shown.mesh.matrixWorldNeedsUpdate = true;
			drawn.push(shown);
		}
		for (const gone of this.trails.filter(each => !drawn.includes(each))) {
			this.scene.remove(gone.mesh);
			gone.geometry.dispose();
			gone.mesh.material.dispose();
		}
		this.trails = drawn;
	}

	setLights(lights: readonly IBaseHalfWorldSceneLight[]): void {
		this.lights = lights;
		this.applyLights();
	}

	setDisplays(displays: readonly IBaseHalfWorldSceneDisplay[]): void {
		const drawn: IDrawnDisplay[] = [];
		for (const display of displays) {
			const key = `${display.body}|${display.corners.flat().join(',')}|${display.shown.rows}`;
			const shown = this.displays.find(each => each.key === key && !drawn.includes(each)) ?? this.drawnDisplay(key, display);
			// The panel's picture is taken again only where what it shows changed.
			if (shown.shown !== display.shown) {
				shown.shown = display.shown;
				const data = shown.texture.image.data as Uint8Array;
				const columns = shown.texture.image.width;
				for (let row = 0; row < display.shown.rows; row++) {
					for (let column = 0; column < columns; column++) {
						const lit = ((display.shown.pages[(row >> 3) * columns + column] >> (row & 7)) & 1) === 1;
						const at = (row * columns + column) * 4;
						for (let channel = 0; channel < 3; channel++) {
							data[at + channel] = lit ? Math.round(PANEL_WHITE[channel] * display.shown.strength) : 0;
						}
						data[at + 3] = 255;
					}
				}
				shown.texture.needsUpdate = true;
			}
			this.place(shown.mesh, display.body);
			drawn.push(shown);
		}
		for (const gone of this.displays.filter(each => !drawn.includes(each))) {
			this.scene.remove(gone.mesh);
			gone.mesh.geometry.dispose();
			gone.mesh.material.dispose();
			gone.texture.dispose();
		}
		this.displays = drawn;
	}

	/** A display's panel on its face: a quad of two triangles with the panel's picture, nearer than the face. */
	private drawnDisplay(key: string, display: IBaseHalfWorldSceneDisplay): IDrawnDisplay {
		const three = this.three;
		const [topLeft, topRight, bottomLeft] = display.corners;
		const bottomRight = [0, 1, 2].map(axis => topRight[axis] + bottomLeft[axis] - topLeft[axis]);
		const geometry = new three.BufferGeometry();
		geometry.setAttribute('position', new three.BufferAttribute(new Float32Array([...topLeft, ...topRight, ...bottomLeft, ...bottomRight]), 3));
		// The picture's first row is the panel's top.
		geometry.setAttribute('uv', new three.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2));
		geometry.setIndex(new three.BufferAttribute(new Uint16Array([0, 2, 1, 1, 2, 3]), 1));
		const texture = new three.DataTexture(new Uint8Array(128 * display.shown.rows * 4), 128, display.shown.rows);
		// Each pixel a square of its own while it is larger than a pixel of the view; smaller, blended with its neighbours, so that
		// a line one pixel wide stays to be seen.
		texture.magFilter = three.NearestFilter;
		texture.minFilter = three.LinearMipmapLinearFilter;
		texture.generateMipmaps = true;
		const material = new three.ShaderMaterial({
			vertexShader: DISPLAY_VERTEX_SHADER, fragmentShader: DISPLAY_FRAGMENT_SHADER, uniforms: { panel: { value: texture } },
			side: three.DoubleSide, clipping: true, clippingPlanes: [this.plane], polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
		});
		const mesh = new three.Mesh(geometry, material);
		this.scene.add(mesh);
		return { key, body: display.body, mesh, texture, shown: undefined };
	}

	setPressed(body: number | undefined): void {
		this.pressed = body;
		this.applyPressed();
	}

	setGlowsSeen(seen: readonly boolean[]): void {
		this.glowsSeen = seen;
	}

	setBodyMoves(moves: readonly (BaseHalfWorldMatrix | undefined)[]): void {
		this.moves = moves;
		this.applyOffsets();
	}

	setBodyLooks(looks: readonly BaseHalfWorldBodyLook[]): void {
		this.bodies.forEach((body, index) => {
			const look = looks[index] ?? 'solid';
			if (!body || body.look === look) {
				return;
			}
			body.look = look;
			const material = body.mesh.material;
			material.transparent = look === 'through';
			material.depthWrite = look !== 'through';
			material.uniforms.strength.value = look === 'through' ? THROUGH_STRENGTH : 1;
			material.needsUpdate = true;
			body.mesh.visible = look !== 'hidden';
			if (body.edges) {
				body.edges.visible = look !== 'hidden';
				body.edges.material = look === 'through' ? this.throughEdgeMaterial : this.edgeMaterial;
			}
		});
		this.applyMark();
		this.applyFills();
	}

	setSection(section: IBaseHalfWorldSceneSection | undefined): void {
		this.section = section;
		this.applyFills();
	}

	setGapLine(line: { readonly from: BaseHalfWorldVec3; readonly to: BaseHalfWorldVec3 } | undefined): void {
		if (!line) {
			if (this.gapLine) {
				this.gapLine.rim.visible = this.gapLine.line.visible = false;
			}
			return;
		}
		this.gapLine ??= {
			rim: this.lines(new Float32Array(6), this.gapRimMaterial, 0, this.arrowScene),
			line: this.lines(new Float32Array(6), this.gapMaterial, 1, this.arrowScene)
		};
		const pieces = [...line.from, ...line.to];
		this.moveLines(this.gapLine.rim, pieces);
		this.moveLines(this.gapLine.line, pieces);
		this.gapLine.rim.visible = this.gapLine.line.visible = true;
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
		this.gapMaterial.color.setRGB(colors.strongEdge[0], colors.strongEdge[1], colors.strongEdge[2], SRGB);
		this.sharedEdgeMaterial.color.setRGB(colors.problem[0], colors.problem[1], colors.problem[2], SRGB);
		this.sharedFaceMaterial.uniforms.paint.value.splice(0, 3, ...colors.problem);
		this.arrowRimMaterial.color.setRGB(colors.axisRim[0], colors.axisRim[1], colors.axisRim[2], SRGB);
		this.gapRimMaterial.color.setRGB(colors.axisRim[0], colors.axisRim[1], colors.axisRim[2], SRGB);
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
		// Of every body the side of the plane towards the eye is taken away: what is kept is where the plane's distance is not below 0.
		const section = this.section;
		if (section) {
			const side = baseHalfWorldSectionSide(look, section.axis);
			this.plane.normal.set(section.axis === 0 ? -side : 0, section.axis === 1 ? -side : 0, section.axis === 2 ? -side : 0);
			this.plane.constant = side * section.at;
		} else {
			this.plane.normal.set(0, 0, 1);
			this.plane.constant = NO_SECTION;
		}
		this.placeGlows(look);
		// A trail is as wide as the bore of a nozzle, and never thinner than so many pixels at the look's zoom.
		const radius = Math.max(BASEHALF_WORLD_TRAIL_WIDTH, BASEHALF_WORLD_TRAIL_LEAST_PIXELS / look.scale) / 2;
		for (const trail of this.trails) {
			trail.mesh.material.uniforms.radius.value = radius;
		}
		this.renderer.clear();
		this.renderer.render(this.scene, camera);
		if (this.spaces.length > 0) {
			// What the bodies hid is forgotten: the shared space shows through them.
			this.renderer.clearDepth();
			this.renderer.render(this.sharedScene, camera);
		}
		const arrows = this.placeArrows(look);
		if (arrows || this.gapLine?.line.visible) {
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
		this.clearFills();
		if (this.gapLine) {
			this.gapLine.rim.geometry.dispose();
			this.gapLine.line.geometry.dispose();
		}
		for (const glow of this.glows) {
			this.scene.remove(glow);
			glow.material.dispose();
		}
		this.glows.length = 0;
		this.glowGeometry?.dispose();
		this.setTrails([]);
		this.setDisplays([]);
		this.edgeMaterial.dispose();
		this.throughEdgeMaterial.dispose();
		this.countMaterial.dispose();
		this.gapMaterial.dispose();
		this.gapRimMaterial.dispose();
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
		const glow = new Float32Array(source.positions.length / 3);
		geometry.setAttribute('glow', new three.BufferAttribute(glow, 1));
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
				ambient: { value: BASEHALF_WORLD_LIGHT.ambient },
				strength: { value: 1 },
				glowColor: { value: GLOW_COLOR.map(part => part / 255) },
				glowOwn: { value: 0 },
				pressed: { value: 0 },
				heat: { value: 0 },
				heatColor: { value: HEAT_COLOR.map(part => part / 255) }
			},
			clipping: true,
			clippingPlanes: [this.plane],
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
		return { mesh, edges, marked, glow, source, color: body.color, look: 'solid' };
	}

	/**
	 * The fills of a section: for each body whose cut is filled, a pass that
	 * counts where the plane lies inside it and a face over the whole plane,
	 * drawn where the count is odd in the body's colour darkened, flat and lit
	 * as a face square to the plane. Each body's two are drawn after the one
	 * before, so that the counts of two bodies do not meet.
	 */
	private applyFills(): void {
		this.clearFills();
		const section = this.section;
		if (!section) {
			this.applyOffsets();
			return;
		}
		const three = this.three;
		const [u, v] = [0, 1, 2].filter(axis => axis !== section.axis);
		// The face lies over the box of the bodies, and a little beyond it.
		const margin = Math.max(1, ...[0, 1, 2].map(axis => section.box.max[axis] - section.box.min[axis])) * 0.05;
		const corner = (a: number, b: number) => {
			const point = [0, 0, 0];
			point[section.axis] = section.at;
			point[u] = a ? section.box.max[u] + margin : section.box.min[u] - margin;
			point[v] = b ? section.box.max[v] + margin : section.box.min[v] - margin;
			return point;
		};
		const positions = new Float32Array([...corner(0, 0), ...corner(1, 0), ...corner(1, 1), ...corner(0, 1)]);
		const normal = [0, 0, 0];
		normal[section.axis] = 1;
		this.bodies.forEach((body, index) => {
			if (!body || body.look !== 'solid' || !section.filled[index]) {
				return;
			}
			const order = SECTION_ORDER + this.fills.length * 2;
			const count = new three.Mesh(body.mesh.geometry, this.countMaterial);
			count.frustumCulled = false;
			count.renderOrder = order;
			const geometry = new three.BufferGeometry();
			geometry.setAttribute('position', new three.BufferAttribute(positions.slice(), 3));
			geometry.setAttribute('normal', new three.BufferAttribute(new Float32Array([...normal, ...normal, ...normal, ...normal]), 3));
			geometry.setAttribute('marked', new three.BufferAttribute(new Float32Array(4), 1));
			geometry.setAttribute('glow', new three.BufferAttribute(new Float32Array(4), 1));
			const tone = [body.color[0] / 255 * SECTION_TONE, body.color[1] / 255 * SECTION_TONE, body.color[2] / 255 * SECTION_TONE];
			geometry.setAttribute('paint', new three.BufferAttribute(new Float32Array([...tone, ...tone, ...tone, ...tone]), 3));
			geometry.setIndex([0, 1, 2, 0, 2, 3]);
			// Drawn where the count is odd, and the count put back to nothing for the next body as it is drawn.
			const fill = new three.Mesh(geometry, new three.ShaderMaterial({
				vertexShader: BODY_VERTEX_SHADER,
				fragmentShader: BODY_FRAGMENT_SHADER,
				// The cut of a hot body is as hot as the body.
				uniforms: { tint: { value: [0, 0, 0, 0] }, light: { value: [...this.light] }, ambient: { value: BASEHALF_WORLD_LIGHT.ambient }, strength: { value: 1 }, glowColor: { value: [0, 0, 0] }, glowOwn: { value: 0 }, pressed: { value: 0 }, heat: { value: this.heats.get(index) ?? 0 }, heatColor: { value: HEAT_COLOR.map(part => part / 255) } },
				side: three.DoubleSide,
				polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
				stencilWrite: true, stencilRef: 0, stencilFunc: three.NotEqualStencilFunc,
				stencilFail: three.KeepStencilOp, stencilZFail: three.ReplaceStencilOp, stencilZPass: three.ReplaceStencilOp
			}));
			fill.frustumCulled = false;
			fill.renderOrder = order + 1;
			this.scene.add(count, fill);
			this.fills.push({ body: index, count, fill });
		});
		this.applyOffsets();
	}

	private clearFills(): void {
		for (const { count, fill } of this.fills) {
			this.scene.remove(count, fill);
			fill.geometry.dispose();
			fill.material.dispose();
		}
		this.fills = [];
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

	/**
	 * Each body where a pose of the joints and a hand have moved it, with the
	 * lines around it when it is the one selected, and the count of its cut.
	 */
	private applyOffsets(): void {
		// A display's panel moves with its body (D207).
		for (const display of this.displays) {
			this.place(display.mesh, display.body);
		}
		this.bodies.forEach((body, index) => {
			if (body) {
				this.place(body.mesh, index);
				if (body.edges) {
					this.place(body.edges, index);
				}
			}
		});
		if (this.strongEdges) {
			this.place(this.strongEdges, this.mark?.body ?? -1);
		}
		for (const { body, count } of this.fills) {
			this.place(count, body);
		}
	}

	/** Puts what is drawn of a body where its body is shown: turned and moved by its pose, then moved by a hand. */
	private place(drawn: Object3D, body: number): void {
		const [x, y, z] = this.offsets.get(body) ?? [0, 0, 0];
		const m = this.moves[body] ?? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
		drawn.matrixAutoUpdate = false;
		drawn.matrix.set(m[0], m[1], m[2], m[3] + x, m[4], m[5], m[6], m[7] + y, m[8], m[9], m[10], m[11] + z, 0, 0, 0, 1);
		drawn.matrixWorldNeedsUpdate = true;
	}

	/**
	 * Places the arrows for a look: their length in the world is the one that
	 * gives them their size in the view at the look's zoom. Answers whether
	 * there is an arrow to draw.
	 */
	private placeArrows(look: IBaseHalfWorldLook): boolean {
		const wanted = this.arrows;
		if (!wanted) {
			// The arrows drawn before are not drawn with the line of a gap.
			this.drawnArrows?.forEach(arrow => arrow.rim.visible = arrow.line.visible = arrow.head.visible = false);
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

	/** The faces of each light at its strength, and the others at none. */
	private applyLights(): void {
		for (const body of this.bodies) {
			if (body && body.glow.some(value => value !== 0)) {
				body.glow.fill(0);
				body.mesh.geometry.getAttribute('glow').needsUpdate = true;
			}
		}
		this.bodies.forEach((body, index) => {
			if (body) {
				body.mesh.material.uniforms.glowOwn.value = this.lights.some(light => light.body === index && light.own) ? 1 : 0;
			}
		});
		for (const light of this.lights) {
			const body = this.bodies[light.body];
			if (!body) {
				continue;
			}
			const faces = new Set(light.faces);
			const { triangles, triangleFaces } = body.source;
			for (let t = 0; t + 2 < triangles.length; t += 3) {
				if (faces.has(triangleFaces[t / 3])) {
					body.glow[triangles[t]] = body.glow[triangles[t + 1]] = body.glow[triangles[t + 2]] = light.strength;
				}
			}
			body.mesh.geometry.getAttribute('glow').needsUpdate = true;
		}
	}

	private applyPressed(): void {
		this.bodies.forEach((body, index) => {
			if (body) {
				body.mesh.material.uniforms.pressed.value = index === this.pressed ? 1 : 0;
			}
		});
	}

	/** Each body toward the colour of heat by its share, and the fill of its cut with it. */
	private applyHeats(): void {
		this.bodies.forEach((body, index) => {
			if (body) {
				body.mesh.material.uniforms.heat.value = this.heats.get(index) ?? 0;
			}
		});
		for (const { body, fill } of this.fills) {
			fill.material.uniforms.heat.value = this.heats.get(body) ?? 0;
		}
	}

	/** The instances of a trail's pieces over its numbers, each a square of four corners from the start of its piece (-1) to its end (1), and across it. */
	private drawnTrail(points: Float32Array): IDrawnTrail {
		const three = this.three;
		const geometry = new three.InstancedBufferGeometry();
		geometry.setAttribute('position', new three.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
		geometry.setIndex([0, 1, 2, 0, 2, 3]);
		// A piece reads its point and the next one from the same numbers: four apart, four each.
		const buffer = new three.InstancedInterleavedBuffer(points, 4, 1);
		buffer.setUsage(three.DynamicDrawUsage);
		geometry.setAttribute('instanceStart', new three.InterleavedBufferAttribute(buffer, 4, 0));
		geometry.setAttribute('instanceEnd', new three.InterleavedBufferAttribute(buffer, 4, 4));
		geometry.instanceCount = 0;
		const mesh = new three.Mesh(geometry, new three.ShaderMaterial({
			vertexShader: TRAIL_VERTEX_SHADER,
			fragmentShader: TRAIL_FRAGMENT_SHADER,
			uniforms: { radius: { value: BASEHALF_WORLD_TRAIL_WIDTH / 2 }, paint: { value: [1, 1, 1] }, light: { value: [...this.light] }, ambient: { value: BASEHALF_WORLD_LIGHT.ambient } },
			clipping: true,
			clippingPlanes: [this.plane]
		}));
		mesh.frustumCulled = false;
		mesh.renderOrder = TRAIL_ORDER;
		this.scene.add(mesh);
		return { points, buffer, geometry, mesh };
	}

	/**
	 * Places the glow of each light for a look: about the middle of its part
	 * where its body is shown, as large as twice the part's reach and never
	 * smaller than its least pixels at the look's zoom. A light of a hidden
	 * body has none, and neither has one whose middle is not seen.
	 */
	private placeGlows(look: IBaseHalfWorldLook): void {
		const three = this.three;
		this.glowGeometry ??= (() => {
			const geometry = new three.BufferGeometry();
			geometry.setAttribute('position', new three.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
			geometry.setIndex([0, 1, 2, 0, 2, 3]);
			return geometry;
		})();
		while (this.glows.length < this.lights.length) {
			const glow = new three.Mesh(this.glowGeometry, new three.ShaderMaterial({
				vertexShader: GLOW_VERTEX_SHADER,
				fragmentShader: GLOW_FRAGMENT_SHADER,
				uniforms: { center: { value: new three.Vector3() }, radius: { value: 1 }, ratio: { value: 0.5 }, strength: { value: 0 }, glowColor: { value: GLOW_COLOR.map(part => part / 255) } },
				clipping: true,
				clippingPlanes: [this.plane],
				side: three.DoubleSide,
				transparent: true,
				depthTest: false,
				depthWrite: false
			}));
			glow.frustumCulled = false;
			glow.renderOrder = GLOW_ORDER;
			this.scene.add(glow);
			this.glows.push(glow);
		}
		this.glows.forEach((glow, index) => {
			const light = this.lights[index];
			const body = light ? this.bodies[light.body] : undefined;
			glow.visible = !!light && !!body && body.look !== 'hidden' && light.strength > 0 && this.glowsSeen[index] !== false;
			if (!light || !glow.visible) {
				return;
			}
			const m = this.moves[light.body] ?? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
			const [x, y, z] = this.offsets.get(light.body) ?? [0, 0, 0];
			const [px, py, pz] = light.middle;
			const uniforms = glow.material.uniforms;
			uniforms.center.value.set(
				m[0] * px + m[1] * py + m[2] * pz + m[3] + x,
				m[4] * px + m[5] * py + m[6] * pz + m[7] + y,
				m[8] * px + m[9] * py + m[10] * pz + m[11] + z
			);
			const radius = Math.max(GLOW_REACH * light.reach, GLOW_MIN_PIXELS / look.scale);
			uniforms.radius.value = radius;
			uniforms.ratio.value = Math.min(1, light.reach / radius);
			uniforms.strength.value = light.strength;
			// A lamp of the world glows in its own colour at its full brightness, as its faces give it.
			const peak = Math.max(...body!.color);
			uniforms.glowColor.value = light.own && peak > 10 ? body!.color.map(part => part / peak) : GLOW_COLOR.map(part => part / 255);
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
		// After the edges, which lie in the same places: the stronger line is the one that shows. A hidden body has none.
		if (mark && mark.lines.length >= 6 && this.bodies[mark.body]?.look !== 'hidden') {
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
