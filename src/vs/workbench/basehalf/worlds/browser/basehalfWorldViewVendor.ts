/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { FileAccess } from '../../../../base/common/network.js';
import type { AlwaysStencilFunc, BufferAttribute, BufferGeometry, DataTexture, DoubleSide, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, InvertStencilOp, KeepStencilOp, LinearMipmapLinearFilter, Mesh, NearestFilter, NotEqualStencilFunc, OrthographicCamera, PerspectiveCamera, Plane, ReplaceStencilOp, Scene, ShaderMaterial, Vector3, WebGLRenderer } from 'three';
import type { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import type { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import type { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';

/**
 * What the world view draws with: three.js, built into a bundle of its own
 * (`extensions/basehalf/world-view-vendor-src`). The window imports the
 * bundle by URL when a world view first opens, as the canvas imports what it
 * draws with, so a window that shows no world never loads it. Only the types
 * are imported here; they are erased when this module is compiled.
 */
export interface IBaseHalfWorldViewVendor {
	readonly AlwaysStencilFunc: typeof AlwaysStencilFunc;
	readonly BufferAttribute: typeof BufferAttribute;
	readonly BufferGeometry: typeof BufferGeometry;
	readonly DataTexture: typeof DataTexture;
	readonly DoubleSide: typeof DoubleSide;
	readonly DynamicDrawUsage: typeof DynamicDrawUsage;
	readonly InstancedBufferGeometry: typeof InstancedBufferGeometry;
	readonly InstancedInterleavedBuffer: typeof InstancedInterleavedBuffer;
	readonly InterleavedBufferAttribute: typeof InterleavedBufferAttribute;
	readonly InvertStencilOp: typeof InvertStencilOp;
	readonly KeepStencilOp: typeof KeepStencilOp;
	readonly LinearMipmapLinearFilter: typeof LinearMipmapLinearFilter;
	readonly LineMaterial: typeof LineMaterial;
	readonly LineSegments2: typeof LineSegments2;
	readonly LineSegmentsGeometry: typeof LineSegmentsGeometry;
	readonly Mesh: typeof Mesh;
	readonly NearestFilter: typeof NearestFilter;
	readonly NotEqualStencilFunc: typeof NotEqualStencilFunc;
	readonly OrthographicCamera: typeof OrthographicCamera;
	readonly PerspectiveCamera: typeof PerspectiveCamera;
	readonly Plane: typeof Plane;
	readonly ReplaceStencilOp: typeof ReplaceStencilOp;
	readonly Scene: typeof Scene;
	readonly ShaderMaterial: typeof ShaderMaterial;
	readonly Vector3: typeof Vector3;
	readonly WebGLRenderer: typeof WebGLRenderer;
}

const WORLD_VIEW_VENDOR_SCRIPT = 'vs/../../extensions/basehalf/world-view-vendor-out/worldViewVendor.js';

let vendor: Promise<IBaseHalfWorldViewVendor> | undefined;

/** The bundle, loaded once for the window. A load that failed is tried again by the next view. */
export function loadBaseHalfWorldViewVendor(): Promise<IBaseHalfWorldViewVendor> {
	if (!vendor) {
		const moduleUrl = FileAccess.asBrowserUri(WORLD_VIEW_VENDOR_SCRIPT).toString(true);
		vendor = import(moduleUrl).then(
			module => module as unknown as IBaseHalfWorldViewVendor,
			error => {
				vendor = undefined;
				throw error;
			}
		);
	}
	return vendor;
}
