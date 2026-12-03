/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// What the world view of Card Detail draws with (docs/specs/worlds.md, "The
// world view"): three.js, taken into one bundle that the window loads by URL
// when a world view first opens. Keep this list explicit: the view uses only
// these names, and every name more is weight in the bundle.
export {
	AlwaysStencilFunc,
	BufferAttribute,
	BufferGeometry,
	DataTexture,
	DoubleSide,
	DynamicDrawUsage,
	InstancedBufferGeometry,
	InstancedInterleavedBuffer,
	InterleavedBufferAttribute,
	InvertStencilOp,
	KeepStencilOp,
	LinearMipmapLinearFilter,
	Mesh,
	NearestFilter,
	NotEqualStencilFunc,
	OrthographicCamera,
	PerspectiveCamera,
	Plane,
	ReplaceStencilOp,
	Scene,
	ShaderMaterial,
	Vector3,
	WebGLRenderer,
} from 'three';
// A line of WebGL is one device pixel wide whatever is asked of it. These
// draw each edge as a strip of the asked width, in pixels of the view.
export { LineMaterial } from 'three/addons/lines/LineMaterial.js';
export { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
export { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
