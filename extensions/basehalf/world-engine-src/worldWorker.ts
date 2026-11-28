/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The worker of the window that builds worlds (Worlds, "Limits"). It runs the
// engine in this thread, so that building never holds up the window, and it
// keeps the bodies of each world it was asked for, so that a changed world is
// built again from its first changed step.

import { BaseHalfWorldBuilder } from '../../../src/vs/platform/basehalfWorlds/common/basehalfWorldBuilder.js';
import { baseHalfWorldFaceNameText } from '../../../src/vs/platform/basehalfWorlds/common/basehalfWorldFaceNames.js';
import { type BaseHalfWorldKernelModule, instantiateBaseHalfWorldKernel } from '../../../src/vs/platform/basehalfWorlds/common/basehalfWorldKernelModule.js';
import { type BaseHalfWorldColor, drawBaseHalfWorldPicture, type IBaseHalfWorldMesh } from '../../../src/vs/platform/basehalfWorlds/common/basehalfWorldPicture.js';
import { BASEHALF_WORLD_WORKER_FAILED, BASEHALF_WORLD_WORKER_LOADED, BASEHALF_WORLD_WORKER_READY, type BaseHalfWorldBuildReply, type BaseHalfWorldWorkerRequest, type IBaseHalfWorldBuildRequest, type IBaseHalfWorldBuiltObjectData, type IBaseHalfWorldInterferenceData } from '../../../src/vs/platform/basehalfWorlds/common/basehalfWorldWorkerProtocol.js';

interface IWorkerScope {
	onmessage: ((event: MessageEvent<BaseHalfWorldWorkerRequest>) => void) | null;
	postMessage(message: unknown, transfer?: Transferable[]): void;
}

/** The worlds whose bodies are kept. The one built longest ago goes first. */
const WORLDS_KEPT = 12;

const scope = globalThis as unknown as IWorkerScope;
let kernel: BaseHalfWorldKernelModule | undefined;
const builders = new Map<string, BaseHalfWorldBuilder>();

function color(text: string | undefined, fallback: BaseHalfWorldColor): BaseHalfWorldColor {
	const parts = text ? /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(text) : null;
	return parts ? [parseInt(parts[1], 16), parseInt(parts[2], 16), parseInt(parts[3], 16)] : fallback;
}

function build(request: IBaseHalfWorldBuildRequest): { reply: BaseHalfWorldBuildReply; transfer: Transferable[] } {
	const started = performance.now();
	let builder = builders.get(request.key);
	// Taking it out and putting it back makes it the newest.
	builders.delete(request.key);
	builder ??= new BaseHalfWorldBuilder(kernel!);
	builders.set(request.key, builder);
	for (const [key, old] of builders) {
		if (builders.size <= WORLDS_KEPT) {
			break;
		}
		old.dispose();
		builders.delete(key);
	}

	const built = builder.build(request.world, request.used);
	const meshes = new Map<string, IBaseHalfWorldMesh>();
	if (request.meshes || request.picture) {
		for (const object of built.objects) {
			const mesh = builder.mesh(object);
			if (mesh) {
				meshes.set(object.name, mesh);
			}
		}
	}
	const transfer: Transferable[] = [];
	const objects = built.objects.map((object): IBaseHalfWorldBuiltObjectData => {
		// What the window gets is its own copy: the builder keeps the mesh for the next picture.
		const kept = request.meshes ? meshes.get(object.name) : undefined;
		const mesh = kept && {
			positions: kept.positions.slice(), normals: kept.normals.slice(), triangles: kept.triangles.slice(),
			triangleFaces: kept.triangleFaces.slice(), edges: kept.edges.slice()
		};
		if (mesh) {
			transfer.push(mesh.positions.buffer, mesh.normals.buffer, mesh.triangles.buffer, mesh.triangleFaces.buffer, mesh.edges.buffer);
		}
		return { name: object.name, color: object.color, from: object.from, error: object.error, steps: object.steps, faces: object.faces.map(baseHalfWorldFaceNameText), bounds: object.bounds, mesh };
	});
	let picture: { width: number; height: number; pixels: Uint8ClampedArray } | undefined;
	if (request.picture && meshes.size > 0) {
		const wanted = request.picture;
		const drawn = drawBaseHalfWorldPicture(
			built.objects.flatMap(object => {
				const mesh = meshes.get(object.name);
				return mesh ? [{ mesh, color: color(object.color, wanted.bodyColor) }] : [];
			}),
			{ width: wanted.width, height: wanted.height, view: wanted.view, background: undefined, edgeColor: wanted.edgeColor });
		picture = { width: drawn.width, height: drawn.height, pixels: drawn.pixels };
		transfer.push(drawn.pixels.buffer);
	}
	const interferences = (request.checks ? builder.interferences(built) : []).map((pair): IBaseHalfWorldInterferenceData => {
		const mesh = request.meshes ? builder.sharedMesh(built, pair) : undefined;
		if (mesh) {
			transfer.push(mesh.positions.buffer, mesh.normals.buffer, mesh.triangles.buffer, mesh.triangleFaces.buffer, mesh.edges.buffer);
		}
		return { ...pair, mesh };
	});
	return { reply: { type: 'basehalf.world.built', id: request.id, ok: built.ok && interferences.length === 0, objects, interferences, picture, took: performance.now() - started }, transfer };
}

scope.onmessage = event => {
	const request = event.data;
	switch (request.type) {
		case 'basehalf.world.start':
			fetch(request.moduleUrl)
				.then(response => response.ok ? response.arrayBuffer() : Promise.reject(new Error(`The engine's module could not be read (${response.status}).`)))
				.then(bytes => instantiateBaseHalfWorldKernel(bytes))
				.then(loaded => {
					kernel = loaded;
					scope.postMessage({ type: BASEHALF_WORLD_WORKER_READY });
				}, error => scope.postMessage({ type: BASEHALF_WORLD_WORKER_FAILED, message: String(error?.message ?? error) }));
			return;
		case 'basehalf.world.forget':
			builders.get(request.key)?.dispose();
			builders.delete(request.key);
			return;
		case 'basehalf.world.build':
			try {
				const { reply, transfer } = build(request);
				scope.postMessage(reply, transfer);
			} catch (error) {
				// The engine failed in a way no step accounts for: its bodies of this world may be anything.
				builders.delete(request.key);
				const reply: BaseHalfWorldBuildReply = { type: 'basehalf.world.broke', id: request.id, message: String((error as Error)?.message ?? error) };
				scope.postMessage(reply);
			}
			return;
	}
};

scope.postMessage({ type: BASEHALF_WORLD_WORKER_LOADED });
